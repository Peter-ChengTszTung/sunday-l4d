/**
 * Chromium can keep traversing silent, destination-connected panners and
 * filters until JS collects the graph. Keep ownership with the last source
 * that actually feeds each output. This is audio time, so a suspended tab
 * cannot cut off a delayed sound. The longest positional delay is 91 ms
 * plus less than 1 ms between ears. Leave a further 68 ms for filter decay.
 * Room returns, convolution and ambience are shared and never retired here.
 */
export class VoiceTails {
  private holds = new Map<AudioNode, number>();
  private due = new Map<AudioNode, number>();
  private sources = new Set<AudioScheduledSourceNode>();

  private hold(node: AudioNode) {
    this.due.delete(node);
    this.holds.set(node, 1 + (this.holds.get(node) ?? 0));
  }
  private release(node: AudioNode, now: number) {
    const count = this.holds.get(node);
    if (!count) return;
    if (count > 1) this.holds.set(node, count - 1);
    else {
      this.holds.delete(node);
      this.due.set(node, now + 0.16);
    }
  }

  track(
    source: AudioScheduledSourceNode,
    terminal: AudioNode | undefined,
    route: readonly AudioNode[] | undefined,
    ended: () => void,
  ) {
    this.sources.add(source);
    if (terminal) this.hold(terminal);
    if (route) for (const node of route) this.hold(node);
    source.onended = () => {
      source.onended = null;
      this.sources.delete(source);
      const now = source.context.currentTime;
      source.disconnect();
      if (terminal) this.release(terminal, now);
      if (route) for (const node of route) this.release(node, now);
      ended();
    };
  }

  tick(now: number) {
    // Ordered by the last ended event. The first future deadline closes
    // this batch. No timers and no scanning the active source set per tick.
    for (const [node, t] of this.due) {
      if (t > now) break;
      node.disconnect();
      this.due.delete(node);
    }
  }

  clear() {
    for (const source of this.sources) {
      source.onended = null;
      try {
        source.stop();
      } catch {}
      source.disconnect();
    }
    this.sources.clear();
    for (const node of this.holds.keys()) node.disconnect();
    this.holds.clear();
    for (const node of this.due.keys()) node.disconnect();
    this.due.clear();
  }
}

// Local macOS browser smoke test. Use a private store. Leave a user's
// tabs, cookies and Safari automation preferences alone.
import AppKit
import WebKit

guard CommandLine.arguments.count == 2,
      let url = URL(string: CommandLine.arguments[1]),
      url.scheme == "http", url.host == "127.0.0.1"
else { fatalError("Expected loopback URL") }

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let rect = NSRect(x: 0, y: 0, width: 1152, height: 648)
let window = NSWindow(contentRect: rect, styleMask: [.titled], backing: .buffered, defer: false)
window.title = "Local WebKit render check"
let config = WKWebViewConfiguration()
config.websiteDataStore = .nonPersistent()
let view = WKWebView(frame: rect, configuration: config)
window.contentView = view
window.center()
window.orderFront(nil)
view.load(URLRequest(url: url))
app.run()

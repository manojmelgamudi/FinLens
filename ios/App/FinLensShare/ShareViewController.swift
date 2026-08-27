import UIKit
import Social
import MobileCoreServices
import UniformTypeIdentifiers

class ShareViewController: UIViewController {

    let appGroupID = "group.com.finlens.app"
    let actionsKey = "pendingNativeActions"
    let urlScheme = "finlens://import"

    override func viewDidLoad() {
        super.viewDidLoad()
        
        // Add a simple loading indicator
        view.backgroundColor = .systemBackground
        let spinner = UIActivityIndicatorView(style: .large)
        spinner.translatesAutoresizingMaskIntoConstraints = false
        spinner.startAnimating()
        view.addSubview(spinner)
        NSLayoutConstraint.activate([
            spinner.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            spinner.centerYAnchor.constraint(equalTo: view.centerYAnchor)
        ])

        processAttachments()
    }

    private func processAttachments() {
        guard let extensionItem = extensionContext?.inputItems.first as? NSExtensionItem,
              let itemProviders = extensionItem.attachments else {
            completeRequest()
            return
        }

        // Find the first image
        for provider in itemProviders {
            if provider.hasItemConformingToTypeIdentifier(UTType.image.identifier) {
                provider.loadItem(forTypeIdentifier: UTType.image.identifier, options: nil) { [weak self] (item, error) in
                    guard let self = self, error == nil else {
                        self?.completeRequest()
                        return
                    }

                    var imageURL: URL?
                    if let url = item as? URL {
                        imageURL = url
                    } else if let image = item as? UIImage {
                        // If it's a raw UIImage (rare for Share extension, but possible), save it to a temp dir first
                        let tempURL = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".jpg")
                        if let data = image.jpegData(compressionQuality: 0.9) {
                            try? data.write(to: tempURL)
                            imageURL = tempURL
                        }
                    } else if let data = item as? Data {
                        let tempURL = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".jpg")
                        try? data.write(to: tempURL)
                        imageURL = tempURL
                    }

                    if let imageURL = imageURL {
                        self.handleImage(url: imageURL)
                    } else {
                        self.completeRequest()
                    }
                }
                return // We only process the first image for now
            }
        }
        
        completeRequest()
    }

    private func handleImage(url: URL) {
        // 1. Get shared container
        guard let containerURL = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroupID) else {
            completeRequest()
            return
        }

        // 2. Generate unique filename and copy
        let filename = UUID().uuidString + "-" + url.lastPathComponent
        let destinationURL = containerURL.appendingPathComponent(filename)

        do {
            try FileManager.default.copyItem(at: url, to: destinationURL)
            
            // 3. Create Handoff Payload
            createHandoffAction(imagePath: destinationURL.path)
            
            // 4. Open Main App
            openMainApp()
        } catch {
            print("Failed to copy shared image: \(error)")
            completeRequest()
        }
    }

    private func createHandoffAction(imagePath: String) {
        guard let defaults = UserDefaults(suiteName: appGroupID) else { return }

        var actions = defaults.array(forKey: actionsKey) as? [[String: Any]] ?? []

        let payload: [String: Any] = [
            "id": UUID().uuidString,
            "source": "share",
            "action": "import_receipt",
            "createdAt": Date().timeIntervalSince1970 * 1000,
            "status": "pending",
            "payload": [
                "path": imagePath
            ]
        ]

        actions.append(payload)
        defaults.set(actions, forKey: actionsKey)
    }

    private func openMainApp() {
        // Extensions cannot use UIApplication.shared.open() directly.
        // We must use the responder chain to open the URL.
        guard let url = URL(string: urlScheme) else {
            completeRequest()
            return
        }
        
        var responder: UIResponder? = self
        while responder != nil {
            if let application = responder as? UIApplication {
                application.perform(Selector("openURL:"), with: url)
                break
            }
            responder = responder?.next
        }
        
        // Sometimes the responder chain trick doesn't work in newer iOS versions for Extensions.
        // If the app doesn't open, the user will still find the action waiting when they open FinLens manually.
        // Apple actively blocks automated deep linking from Share Extensions unless using ExtensionContext.open
        if responder == nil {
            let context = NSExtensionContext()
            context.open(url, completionHandler: nil)
            
            // Note: extensionContext?.open() is private API, so we use a safe fallback:
            self.extensionContext?.perform(Selector("openURL:completionHandler:"), with: url, with: nil)
        }

        completeRequest()
    }

    private func completeRequest() {
        DispatchQueue.main.async {
            self.extensionContext?.completeRequest(returningItems: [], completionHandler: nil)
        }
    }
}

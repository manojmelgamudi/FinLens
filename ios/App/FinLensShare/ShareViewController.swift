import UIKit
import Social
import MobileCoreServices
import UniformTypeIdentifiers

class ShareViewController: UIViewController {
    
    override func viewDidLoad() {
        super.viewDidLoad()
        self.view.backgroundColor = .clear
    }
    
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        handleSharedFile()
    }
    
    private func showAlertAndComplete(_ message: String) {
        DispatchQueue.main.async {
            let alert = UIAlertController(title: "FinLens Share Diagnostic", message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default, handler: { _ in
                self.extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
            }))
            self.present(alert, animated: true)
        }
    }
    
    private func handleSharedFile() {
        guard let extensionItem = extensionContext?.inputItems.first as? NSExtensionItem,
              let attachments = extensionItem.attachments else {
            showAlertAndComplete("No attachments found.")
            return
        }
        
        let imageType = UTType.image.identifier
        
        for provider in attachments {
            if provider.hasItemConformingToTypeIdentifier(imageType) {
                let typeToLoad = provider.registeredTypeIdentifiers.first(where: { 
                    UTType(String($0))?.conforms(to: .image) == true 
                }) ?? imageType
                
                provider.loadItem(forTypeIdentifier: typeToLoad, options: nil) { [weak self] (item, error) in
                    if let error = error {
                        self?.showAlertAndComplete("Error loading image: \(error.localizedDescription)")
                        return
                    }
                    
                    var imageData: Data?
                    
                    if let url = item as? URL {
                        do {
                            imageData = try Data(contentsOf: url)
                        } catch {
                            self?.showAlertAndComplete("Failed to read URL data: \(error.localizedDescription)")
                            return
                        }
                    } else if let image = item as? UIImage {
                        imageData = image.jpegData(compressionQuality: 0.9)
                    } else if let data = item as? Data {
                        imageData = data
                    }
                    
                    if let data = imageData {
                        self?.saveToAppGroupAndLaunch(data: data)
                    } else {
                        self?.showAlertAndComplete("Could not extract image data. Item type: \(type(of: item))")
                    }
                }
                return
            }
        }
        
        showAlertAndComplete("No image found in share payload.")
    }
    
    private func saveToAppGroupAndLaunch(data: Data) {
        let fileManager = FileManager.default
        guard let groupURL = fileManager.containerURL(forSecurityApplicationGroupIdentifier: "group.com.finlens.app") else {
            showAlertAndComplete("App Group container not found. Did you enable App Groups capability in Xcode?")
            return
        }
        
        let fileURL = groupURL.appendingPathComponent("PendingShare.jpg")
        
        do {
            try data.write(to: fileURL)
            DispatchQueue.main.async {
                self.openMainApp()
            }
        } catch {
            showAlertAndComplete("Failed to save image to App Group: \(error.localizedDescription)")
        }
    }
    
    private func openMainApp() {
        guard let url = URL(string: "finlens://share") else {
            showAlertAndComplete("Invalid URL string.")
            return
        }
        
        var success = false
        
        // Method 1: Responder chain
        let selector = sel_registerName("openURL:")
        var responder: UIResponder? = self
        while responder != nil {
            if responder?.responds(to: selector) == true && responder !== self {
                responder?.perform(selector, with: url)
                success = true
                break
            }
            responder = responder?.next
        }
        
        // Method 2: Objective-C sharedApplication trick
        if !success {
            if let sharedApp = UIApplication.perform(NSSelectorFromString("sharedApplication"))?.takeUnretainedValue() as? UIApplication {
                sharedApp.perform(selector, with: url)
                success = true
            }
        }
        
        // Method 3: extensionContext open
        if !success {
            self.extensionContext?.perform(sel_registerName("openURL:completionHandler:"), with: url, with: nil)
            success = true // We assume it fires
        }
        
        // Wait briefly for launch to trigger before completing request
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
            if success {
                self.extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
            } else {
                self.showAlertAndComplete("Failed to open FinLens app. URL scheme might be blocked.")
            }
        }
    }
}

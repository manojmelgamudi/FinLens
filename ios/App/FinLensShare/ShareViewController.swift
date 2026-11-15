import UIKit
import Social
import MobileCoreServices
import UniformTypeIdentifiers
import UserNotifications

class ShareViewController: UIViewController {
    
    private let containerView = UIView()
    private let titleLabel = UILabel()
    private let statusLabel = UILabel()
    private let spinner = UIActivityIndicatorView(style: .medium)
    private let actionButton = UIButton(type: .system)
    private let closeButton = UIButton(type: .system)
    
    private var isSuccess = false
    
    override func viewDidLoad() {
        super.viewDidLoad()
        setupUI()
    }
    
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        handleSharedItems()
    }
    
    private func setupUI() {
        view.backgroundColor = UIColor.black.withAlphaComponent(0.4)
        
        containerView.backgroundColor = UIColor(dynamicProvider: { trait in
            return trait.userInterfaceStyle == .dark ? UIColor(white: 0.15, alpha: 1.0) : .white
        })
        containerView.layer.cornerRadius = 16
        containerView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(containerView)
        
        titleLabel.text = "FinLens"
        titleLabel.font = .systemFont(ofSize: 20, weight: .bold)
        titleLabel.textAlignment = .center
        titleLabel.translatesAutoresizingMaskIntoConstraints = false
        
        statusLabel.text = "Importing..."
        statusLabel.font = .systemFont(ofSize: 16, weight: .regular)
        statusLabel.textAlignment = .center
        statusLabel.numberOfLines = 0
        statusLabel.translatesAutoresizingMaskIntoConstraints = false
        
        spinner.translatesAutoresizingMaskIntoConstraints = false
        spinner.startAnimating()
        
        actionButton.setTitle("Try Again", for: .normal)
        actionButton.titleLabel?.font = .systemFont(ofSize: 16, weight: .semibold)
        actionButton.backgroundColor = UIColor.systemBlue
        actionButton.setTitleColor(.white, for: .normal)
        actionButton.layer.cornerRadius = 8
        actionButton.translatesAutoresizingMaskIntoConstraints = false
        actionButton.isHidden = true
        actionButton.addTarget(self, action: #selector(actionButtonTapped), for: .touchUpInside)
        
        closeButton.setTitle("Cancel", for: .normal)
        closeButton.titleLabel?.font = .systemFont(ofSize: 16, weight: .regular)
        closeButton.translatesAutoresizingMaskIntoConstraints = false
        closeButton.isHidden = true
        closeButton.addTarget(self, action: #selector(closeButtonTapped), for: .touchUpInside)
        
        containerView.addSubview(titleLabel)
        containerView.addSubview(statusLabel)
        containerView.addSubview(spinner)
        containerView.addSubview(actionButton)
        containerView.addSubview(closeButton)
        
        NSLayoutConstraint.activate([
            containerView.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            containerView.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            containerView.widthAnchor.constraint(equalToConstant: 240),
            
            titleLabel.topAnchor.constraint(equalTo: containerView.topAnchor, constant: 24),
            titleLabel.leadingAnchor.constraint(equalTo: containerView.leadingAnchor, constant: 16),
            titleLabel.trailingAnchor.constraint(equalTo: containerView.trailingAnchor, constant: -16),
            
            spinner.topAnchor.constraint(equalTo: titleLabel.bottomAnchor, constant: 16),
            spinner.centerXAnchor.constraint(equalTo: containerView.centerXAnchor),
            
            statusLabel.topAnchor.constraint(equalTo: spinner.bottomAnchor, constant: 16),
            statusLabel.leadingAnchor.constraint(equalTo: containerView.leadingAnchor, constant: 16),
            statusLabel.trailingAnchor.constraint(equalTo: containerView.trailingAnchor, constant: -16),
            
            actionButton.topAnchor.constraint(equalTo: statusLabel.bottomAnchor, constant: 24),
            actionButton.leadingAnchor.constraint(equalTo: containerView.leadingAnchor, constant: 16),
            actionButton.trailingAnchor.constraint(equalTo: containerView.trailingAnchor, constant: -16),
            actionButton.heightAnchor.constraint(equalToConstant: 44),
            
            closeButton.topAnchor.constraint(equalTo: actionButton.bottomAnchor, constant: 8),
            closeButton.leadingAnchor.constraint(equalTo: containerView.leadingAnchor, constant: 16),
            closeButton.trailingAnchor.constraint(equalTo: containerView.trailingAnchor, constant: -16),
            closeButton.bottomAnchor.constraint(equalTo: containerView.bottomAnchor, constant: -16),
            closeButton.heightAnchor.constraint(equalToConstant: 44)
        ])
    }
    
    private func updateUIForSuccessAndComplete() {
        DispatchQueue.main.async {
            self.spinner.stopAnimating()
            self.spinner.isHidden = true
            self.statusLabel.text = "Saved"
            
            // Wait briefly so the user sees "Saved", then trigger notification and close
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) {
                self.triggerLocalNotification()
            }
        }
    }
    
    private func updateUIForError(_ message: String) {
        DispatchQueue.main.async {
            self.spinner.stopAnimating()
            self.spinner.isHidden = true
            self.statusLabel.text = "Couldn't receive this item.\n\(message)"
            self.actionButton.isHidden = false
            self.closeButton.isHidden = false
            self.isSuccess = false
        }
    }
    
    @objc private func actionButtonTapped() {
        // Try again
        self.spinner.isHidden = false
        self.spinner.startAnimating()
        self.actionButton.isHidden = true
        self.closeButton.isHidden = true
        self.statusLabel.text = "Importing..."
        handleSharedItems()
    }
    
    @objc private func closeButtonTapped() {
        self.extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
    }
    
    private func handleSharedItems() {
        guard let extensionItem = extensionContext?.inputItems.first as? NSExtensionItem,
              let attachments = extensionItem.attachments, !attachments.isEmpty else {
            updateUIForError("No attachments found.")
            return
        }
        
        var images: [URL] = []
        var textContent = ""
        var urlContent = ""
        var hasError = false
        
        let dispatchGroup = DispatchGroup()
        
        for provider in attachments {
            dispatchGroup.enter()
            
            if provider.hasItemConformingToTypeIdentifier(UTType.image.identifier) {
                let typeToLoad = provider.registeredTypeIdentifiers.first(where: {
                    UTType(String($0))?.conforms(to: .image) == true
                }) ?? UTType.image.identifier
                
                provider.loadItem(forTypeIdentifier: typeToLoad, options: nil) { (item, error) in
                    defer { dispatchGroup.leave() }
                    if let url = item as? URL {
                        if let tempURL = self.copyToAppGroupTemp(url: url) {
                            images.append(tempURL)
                        } else {
                            hasError = true
                        }
                    } else if let image = item as? UIImage {
                        if let tempURL = self.saveImageToAppGroupTemp(image: image) {
                            images.append(tempURL)
                        } else {
                            hasError = true
                        }
                    } else if let data = item as? Data {
                        if let tempURL = self.saveDataToAppGroupTemp(data: data, extensionString: "jpg") {
                            images.append(tempURL)
                        } else {
                            hasError = true
                        }
                    }
                }
            } else if provider.hasItemConformingToTypeIdentifier(UTType.pdf.identifier) {
                provider.loadItem(forTypeIdentifier: UTType.pdf.identifier, options: nil) { (item, error) in
                    defer { dispatchGroup.leave() }
                    if let url = item as? URL {
                        if let tempURL = self.copyToAppGroupTemp(url: url) {
                            images.append(tempURL)
                        } else {
                            hasError = true
                        }
                    }
                }
            } else if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) && !provider.hasItemConformingToTypeIdentifier(UTType.fileURL.identifier) {
                provider.loadItem(forTypeIdentifier: UTType.url.identifier, options: nil) { (item, error) in
                    defer { dispatchGroup.leave() }
                    if let url = item as? URL {
                        urlContent = url.absoluteString
                    }
                }
            } else if provider.hasItemConformingToTypeIdentifier(UTType.text.identifier) {
                provider.loadItem(forTypeIdentifier: UTType.text.identifier, options: nil) { (item, error) in
                    defer { dispatchGroup.leave() }
                    if let text = item as? String {
                        textContent = text
                    }
                }
            } else {
                dispatchGroup.leave()
            }
        }
        
        dispatchGroup.notify(queue: .main) {
            if images.isEmpty && textContent.isEmpty && urlContent.isEmpty {
                self.updateUIForError(hasError ? "Failed to process files." : "Unsupported file type.")
            } else {
                self.processGatheredItems(images: images, text: textContent, url: urlContent)
            }
        }
    }
    
    private func processGatheredItems(images: [URL], text: String, url: String) {
        var payload: [String: Any] = [:]
        var actionName = "error"
        
        if !images.isEmpty {
            if images.count == 1 {
                actionName = "import_receipt"
                payload["path"] = images.first!.absoluteString
            } else {
                actionName = "import_receipt_multiple"
                payload["paths"] = images.map { $0.absoluteString }
            }
        } else if !text.isEmpty || !url.isEmpty {
            actionName = "import_text"
            if !text.isEmpty { payload["text"] = text }
            if !url.isEmpty { payload["url"] = url }
        }
        
        if actionName != "error" {
            let success = self.addActionToHandoff(action: actionName, payload: payload)
            if success {
                self.updateUIForSuccessAndComplete()
            } else {
                self.updateUIForError("Storage unavailable.")
            }
        } else {
            self.updateUIForError("No valid data found.")
        }
    }
    
    private func getAppGroupURL() -> URL? {
        return FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.com.finlens.app")
    }
    
    private func getSharedImportsDir() -> URL? {
        guard let groupURL = getAppGroupURL() else { return nil }
        let dirURL = groupURL.appendingPathComponent("shared_imports")
        if !FileManager.default.fileExists(atPath: dirURL.path) {
            try? FileManager.default.createDirectory(at: dirURL, withIntermediateDirectories: true, attributes: nil)
        }
        return dirURL
    }
    
    private func copyToAppGroupTemp(url: URL) -> URL? {
        guard let dirURL = getSharedImportsDir() else { return nil }
        let fileName = UUID().uuidString + "." + url.pathExtension
        let destURL = dirURL.appendingPathComponent(fileName)
        do {
            if FileManager.default.fileExists(atPath: destURL.path) {
                try FileManager.default.removeItem(at: destURL)
            }
            try FileManager.default.copyItem(at: url, to: destURL)
            return destURL
        } catch {
            print("Failed to copy file: \(error)")
            return nil
        }
    }
    
    private func saveImageToAppGroupTemp(image: UIImage) -> URL? {
        guard let data = image.jpegData(compressionQuality: 0.9) else { return nil }
        return saveDataToAppGroupTemp(data: data, extensionString: "jpg")
    }
    
    private func saveDataToAppGroupTemp(data: Data, extensionString: String) -> URL? {
        guard let dirURL = getSharedImportsDir() else { return nil }
        let fileName = UUID().uuidString + "." + extensionString
        let destURL = dirURL.appendingPathComponent(fileName)
        do {
            try data.write(to: destURL)
            return destURL
        } catch {
            print("Failed to write data: \(error)")
            return nil
        }
    }
    
    private func addActionToHandoff(action: String, payload: [String: Any]) -> Bool {
        guard let groupURL = getAppGroupURL() else { return false }
        let fileURL = groupURL.appendingPathComponent("pending_actions.json")
        
        var actions: [[String: Any]] = []
        if FileManager.default.fileExists(atPath: fileURL.path) {
            if let data = try? Data(contentsOf: fileURL),
               let existingActions = try? JSONSerialization.jsonObject(with: data, options: []) as? [[String: Any]] {
                actions = existingActions
            }
        }
        
        let newAction: [String: Any] = [
            "id": UUID().uuidString,
            "source": "share",
            "action": action,
            "payload": payload,
            "status": "pending"
        ]
        
        actions.append(newAction)
        
        do {
            let newData = try JSONSerialization.data(withJSONObject: actions, options: [])
            try newData.write(to: fileURL)
            return true
        } catch {
            print("Failed to save action to App Group: \(error)")
            return false
        }
    }
    
    private func triggerLocalNotification() {
        let content = UNMutableNotificationContent()
        content.title = "FinLens Import Ready"
        content.body = "Tap here to continue and extract your transaction."
        content.sound = .default
        content.userInfo = ["route": "/import"]
        
        let request = UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: nil)
        
        UNUserNotificationCenter.current().add(request) { _ in
            DispatchQueue.main.async {
                self.extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
            }
        }
    }
}

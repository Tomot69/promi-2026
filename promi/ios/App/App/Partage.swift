import UIKit
import Capacitor

/// La feuille de partage (lot 6c, `src/natif/partage.ts`) : l'image est écrite dans un dossier temporaire à elle, effacé quand la feuille se referme.
@objc(PartagePlugin)
public class PartagePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PartagePlugin"
    public let jsName = "Partage"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "image", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "texte", returnType: CAPPluginReturnPromise)
    ]
    private static var racine: URL { FileManager.default.temporaryDirectory.appendingPathComponent("partage", isDirectory: true) }

    /// ce qu'un partage interrompu (l'app tuée) aurait laissé
    override public func load() {
        try? FileManager.default.removeItem(at: Self.racine)
    }

    @objc func image(_ call: CAPPluginCall) {
        guard let b64 = call.getString("png"), let octets = Data(base64Encoded: b64) else {
            call.reject("image illisible")
            return
        }
        let dossier = Self.racine.appendingPathComponent(UUID().uuidString, isDirectory: true)
        let fichier = dossier.appendingPathComponent(call.getString("nom") ?? "mon-promi.png")
        do {
            try FileManager.default.createDirectory(at: dossier, withIntermediateDirectories: true)
            try octets.write(to: fichier)
        } catch {
            try? FileManager.default.removeItem(at: dossier)
            call.reject("image non écrite")
            return
        }
        ouvrir([fichier]) { partagee in
            try? FileManager.default.removeItem(at: dossier)
            let restes = (try? FileManager.default.contentsOfDirectory(atPath: Self.racine.path).count) ?? 0
            call.resolve(["partagee": partagee, "restes": restes])
        }
    }

    @objc func texte(_ call: CAPPluginCall) {
        var objets: [Any] = [call.getString("texte") ?? ""]
        if let u = URL(string: call.getString("url") ?? "") { objets.append(u) }
        ouvrir(objets) { call.resolve(["partagee": $0]) }
    }

    private func ouvrir(_ objets: [Any], _ fin: @escaping (Bool) -> Void) {
        DispatchQueue.main.async {
            guard let vue = self.bridge?.viewController, vue.presentedViewController == nil else {
                fin(false)
                return
            }
            let feuille = UIActivityViewController(activityItems: objets, applicationActivities: nil)
            feuille.completionWithItemsHandler = { _, partagee, _, _ in fin(partagee) }
            feuille.popoverPresentationController?.sourceView = vue.view
            feuille.popoverPresentationController?.sourceRect = CGRect(x: vue.view.bounds.midX, y: vue.view.bounds.maxY, width: 0, height: 0)
            vue.present(feuille, animated: true)
        }
    }
}

/// le pont de Capacitor, et notre module
class PontPromi: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(PartagePlugin())
    }
}

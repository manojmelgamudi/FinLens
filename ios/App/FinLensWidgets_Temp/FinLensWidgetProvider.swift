import WidgetKit
import SwiftUI

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> SimpleEntry {
        SimpleEntry(date: Date(), snapshot: FinLensWidgetSnapshot.placeholder)
    }

    func getSnapshot(in context: Context, completion: @escaping (SimpleEntry) -> ()) {
        let entry = SimpleEntry(date: Date(), snapshot: fetchSnapshot() ?? FinLensWidgetSnapshot.placeholder)
        completion(entry)
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> ()) {
        let entry = SimpleEntry(date: Date(), snapshot: fetchSnapshot())
        // Since we reload via WidgetCenter on change, we can just set an hourly refresh as a fallback
        let nextUpdate = Calendar.current.date(byAdding: .hour, value: 1, to: Date())!
        let timeline = Timeline(entries: [entry], policy: .after(nextUpdate))
        completion(timeline)
    }
    
    private func fetchSnapshot() -> FinLensWidgetSnapshot? {
        guard let defaults = UserDefaults(suiteName: "group.com.finlens.app"),
              let jsonString = defaults.string(forKey: "widgetSnapshot"),
              let data = jsonString.data(using: .utf8) else {
            return nil
        }
        return try? JSONDecoder().decode(FinLensWidgetSnapshot.self, from: data)
    }
}

struct SimpleEntry: TimelineEntry {
    let date: Date
    let snapshot: FinLensWidgetSnapshot?
}

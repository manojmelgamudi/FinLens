export class NotificationSettingsService {
  static getSettings() {
    return {
      pushEnabled: false,
      emailEnabled: false,
      inAppEnabled: true,
    };
  }

  static async updateSettings(settings: any) {
    // Save to user preferences in firestore/local
    console.log("Updated settings", settings);
  }
}

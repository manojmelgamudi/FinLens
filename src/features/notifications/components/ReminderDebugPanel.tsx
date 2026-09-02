import React, { useState, useEffect } from "react";
import { db } from "@/src/features/core/db/db";
import { PaymentReminderSync } from "../services/PaymentReminderSync";
import { WebNotificationProvider } from "../reminderEngine/WebNotificationProvider";

export function ReminderDebugPanel() {
  const [history, setHistory] = useState<any[]>([]);
  const [permission, setPermission] = useState<string>("default");

  useEffect(() => {
    loadHistory();
    if (WebNotificationProvider.isSupported()) {
      setPermission(Notification.permission);
    } else {
      setPermission("unsupported");
    }
  }, []);

  const loadHistory = async () => {
    const records = await db.notificationHistory.toArray();
    setHistory(records.sort((a, b) => b.deliveredAt - a.deliveredAt));
  };

  const handleClearHistory = async () => {
    await db.notificationHistory.clear();
    await loadHistory();
  };

  const handleRunSync = async () => {
    await PaymentReminderSync.syncUpcomingPaymentReminders();
    await loadHistory();
  };

  const handleRequestPermission = async () => {
    if (WebNotificationProvider.isSupported()) {
      const result = await WebNotificationProvider.requestPermission();
      setPermission(result);
    }
  };

  return (
    <div className="p-4 bg-surface border border-border rounded-xl m-4">
      <h2 className="text-lg font-bold mb-4">Reminder Debug Panel</h2>
      
      <div className="flex gap-4 mb-4">
        <div className="text-sm">
          <strong>Permission:</strong> {permission}
        </div>
        {permission !== "granted" && permission !== "unsupported" && (
          <button onClick={handleRequestPermission} className="text-sm text-blue-500 underline">
            Request Permission
          </button>
        )}
      </div>

      <div className="flex gap-4 mb-4">
        <button onClick={handleRunSync} className="px-4 py-2 bg-blue-500 text-white rounded">
          Run Sync Manually
        </button>
        <button onClick={handleClearHistory} className="px-4 py-2 bg-red-500 text-white rounded">
          Clear History
        </button>
      </div>

      <div>
        <h3 className="font-bold mb-2">Notification History ({history.length})</h3>
        <div className="max-h-60 overflow-y-auto space-y-2 border border-border p-2 rounded">
          {history.map((record) => (
            <div key={record.id} className="text-xs p-2 bg-background rounded">
              <div><strong>ID:</strong> {record.id}</div>
              <div><strong>Type:</strong> {record.reminderType}</div>
              <div><strong>Due:</strong> {record.dueDate}</div>
              <div><strong>Delivered:</strong> {new Date(record.deliveredAt).toLocaleString()}</div>
            </div>
          ))}
          {history.length === 0 && <div className="text-sm text-text-secondary">No history found.</div>}
        </div>
      </div>
    </div>
  );
}

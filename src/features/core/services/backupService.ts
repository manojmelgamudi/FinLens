import Papa from 'papaparse';
import { writeTextFile, shareContent, isNativeApp } from '@/src/native';
import { db } from "@/src/features/core/db/db";
import { DatabaseMigrationService } from "@/src/features/core/services/DatabaseMigrationService";

export const BACKUP_FORMAT_NAME = "finlens-backup";
export const CURRENT_BACKUP_VERSION = 2;
export const APP_VERSION = "1.0.0";

export interface FinLensBackupManifest {
  totalRecords: number;
  collections: Record<string, number>;
  exportedAt: string;
}

export interface FinLensPreferencesBackup {
  preferredLocalName?: string | null;
  preferredLocalAvatar?: string | null;
  notificationSettings?: any | null;
  appPin?: string | null;
  theme?: string | null;
  archivedNotifications?: string[] | null;
  [key: string]: any;
}

export interface FinLensTablesBackup {
  transactions: any[];
  people: any[];
  loans: any[];
  recurringItems: any[];
  accounts: any[];
  budgets: any[];
  categories: any[];
  recurringRules: any[];
  reminders: any[];
  tags: any[];
  attachments: any[];
  savingsGoals: any[];
  investments: any[];
  learningCorrections: any[];
  recurringOccurrences: any[];
  groups: any[];
  peopleAgreements: any[];
  peopleRepayments: any[];
  debtRepayments: any[];
  savingsContributions: any[];
  formConfigs: any[];
  financialNotes: any[];
  auditLogs?: any[];
  notificationRecords?: any[];
  [key: string]: any[];
}

export interface FinLensBackupPayload {
  backupVersion: number;
  schemaVersion: number;
  format: typeof BACKUP_FORMAT_NAME;
  exportedAt: string;
  appVersion: string;
  manifest: FinLensBackupManifest;
  data: {
    tables: FinLensTablesBackup;
    preferences: FinLensPreferencesBackup;
  };
}

export interface ImportSummary {
  success: boolean;
  backupVersion: number;
  totalImportedRecords: number;
  collections: Record<string, number>;
  preferencesRestored: string[];
  message: string;
  errors?: string[];
}

const ALL_TABLE_KEYS = [
  "transactions",
  "people",
  "loans",
  "recurringItems",
  "accounts",
  "budgets",
  "categories",
  "recurringRules",
  "reminders",
  "tags",
  "attachments",
  "savingsGoals",
  "investments",
  "learningCorrections",
  "recurringOccurrences",
  "groups",
  "peopleAgreements",
  "peopleRepayments",
  "debtRepayments",
  "savingsContributions",
  "formConfigs",
  "financialNotes",
  "auditLogs",
  "notificationRecords",
] as const;

/**
 * Creates a complete JSON backup payload containing all persistent
 * FinLens user data from IndexedDB tables and localStorage preferences.
 */
export async function createFinLensBackup(): Promise<FinLensBackupPayload> {
  const tableData: FinLensTablesBackup = {
    transactions: [],
    people: [],
    loans: [],
    recurringItems: [],
    accounts: [],
    budgets: [],
    categories: [],
    recurringRules: [],
    reminders: [],
    tags: [],
    attachments: [],
    savingsGoals: [],
    investments: [],
    learningCorrections: [],
    recurringOccurrences: [],
    groups: [],
    peopleAgreements: [],
    peopleRepayments: [],
    debtRepayments: [],
    savingsContributions: [],
    formConfigs: [],
    financialNotes: [],
    auditLogs: [],
    notificationRecords: [],
  };

  const collectionsManifest: Record<string, number> = {};
  let totalRecords = 0;

  // Fetch raw source records for all IndexedDB tables
  for (const tableKey of ALL_TABLE_KEYS) {
    try {
      const records = await db.table(tableKey).toArray();
      tableData[tableKey] = records || [];
      const count = records ? records.length : 0;
      collectionsManifest[tableKey] = count;
      totalRecords += count;
    } catch (err) {
      console.warn(`[Backup] Could not fetch table "${tableKey}":`, err);
      tableData[tableKey] = [];
      collectionsManifest[tableKey] = 0;
    }
  }

  // Gather persistent user preferences from localStorage
  const preferences: FinLensPreferencesBackup = {
    preferredLocalName: localStorage.getItem("preferredLocalName"),
    preferredLocalAvatar: localStorage.getItem("preferredLocalAvatar"),
    appPin: localStorage.getItem("app_pin"),
    theme: localStorage.getItem("finlens-ui-theme"),
  };

  const savedNotifSettings = localStorage.getItem("finlens_notification_settings");
  if (savedNotifSettings) {
    try {
      preferences.notificationSettings = JSON.parse(savedNotifSettings);
    } catch {
      preferences.notificationSettings = null;
    }
  }

  const savedArchivedNotifs = localStorage.getItem("finlens_archived_notifications");
  if (savedArchivedNotifs) {
    try {
      preferences.archivedNotifications = JSON.parse(savedArchivedNotifs);
    } catch {
      preferences.archivedNotifications = [];
    }
  }

  const exportedAt = new Date().toISOString();

  const backupPayload: FinLensBackupPayload = {
    backupVersion: CURRENT_BACKUP_VERSION,
    schemaVersion: db.verno || 1,
    format: BACKUP_FORMAT_NAME,
    exportedAt,
    appVersion: APP_VERSION,
    manifest: {
      totalRecords,
      collections: collectionsManifest,
      exportedAt,
    },
    data: {
      tables: tableData,
      preferences,
    },
  };

  return backupPayload;
}

/**
 * Downloads the complete FinLens backup JSON file locally.
 */

export async function downloadFinLensBackupCSV(): Promise<void> {
  const payload = await createFinLensBackup();
  let csvContent = "";
  
  // Add a nice header
  csvContent += "FinLens Data Export\n";
  csvContent += `Exported At: ${payload.exportedAt}\n\n`;
  
  // Iterate through all tables and convert to CSV
  for (const [tableName, records] of Object.entries(payload.data.tables)) {
    if (Array.isArray(records) && records.length > 0) {
      csvContent += `--- Table: ${tableName} ---\n`;
      const csv = Papa.unparse(records);
      csvContent += csv + "\n\n";
    }
  }

  // Embed the raw JSON in a base64 comment so we could theoretically restore it
  const base64Payload = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  csvContent += `\n# FINLENS_BACKUP:${base64Payload}\n`;

  const dateStr = new Date().toISOString().split("T")[0];
  const filename = `finlens_backup_${dateStr}.csv`;

  if (isNativeApp()) {
    try {
      const uri = await writeTextFile(filename, csvContent);
      await shareContent({
        title: 'Export FinLens CSV',
        text: 'Here is your FinLens data export',
        url: uri,
        dialogTitle: 'Save or Share Export',
      });
    } catch (e) {
      console.error('Error sharing file on native:', e);
      throw new Error('Failed to share backup file on device');
    }
  } else {
    await writeTextFile(filename, csvContent);
  }
}

export async function downloadFinLensBackupPDF(): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const payload = await createFinLensBackup();
  const doc = new jsPDF();
  
  doc.setFontSize(18);
  doc.text("FinLens Data Export", 14, 22);
  doc.setFontSize(11);
  doc.setTextColor(100);
  doc.text(`Exported At: ${payload.exportedAt}`, 14, 30);
  
  let currentY = 40;

  for (const [tableName, records] of Object.entries(payload.data.tables)) {
    if (Array.isArray(records) && records.length > 0) {
      doc.setFontSize(14);
      doc.setTextColor(40);
      doc.text(`Table: ${tableName}`, 14, currentY);
      
      const head = Object.keys(records[0]);
      const body = records.map(record => head.map(key => {
        let val = record[key];
        if (typeof val === 'object') return JSON.stringify(val);
        return String(val);
      }));

      autoTable(doc, {
        startY: currentY + 5,
        head: [head],
        body: body,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2, overflow: 'linebreak' },
        headStyles: { fillColor: [41, 128, 185] },
        margin: { top: 10, right: 14, bottom: 10, left: 14 }
      });
      
      currentY = (doc as any).lastAutoTable.finalY + 15;
      
      if (currentY > 250) {
        doc.addPage();
        currentY = 20;
      }
    }
  }

  // Add the metadata
  const base64Payload = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  doc.setProperties({
    title: 'FinLens Backup',
    subject: 'FINLENS_BACKUP:' + base64Payload
  });

  const dateStr = new Date().toISOString().split("T")[0];
  doc.save(`finlens_backup_${dateStr}.pdf`);
}
export async function downloadFinLensBackup(): Promise<FinLensBackupPayload> {
  const payload = await createFinLensBackup();
  const jsonStr = JSON.stringify(payload, null, 2);
  
  const dateStr = new Date().toISOString().split("T")[0];
  const filename = `finlens_complete_backup_${dateStr}.json`;

  if (isNativeApp()) {
    try {
      const uri = await writeTextFile(filename, jsonStr);
      await shareContent({
        title: 'Export FinLens Backup',
        text: 'Here is your FinLens JSON backup',
        url: uri,
        dialogTitle: 'Save or Share Backup',
      });
    } catch (e) {
      console.error('Error sharing file on native:', e);
      throw new Error('Failed to share backup file on device');
    }
  } else {
    await writeTextFile(filename, jsonStr);
  }

  return payload;
}

/**
 * Normalizes and validates incoming backup JSON content.
 * Supports legacy flat exports (e.g., { transactions: [...], accounts: [...] }).
 */
export function normalizeAndValidateBackup(rawObj: any): {
  version: number;
  tables: FinLensTablesBackup;
  preferences: FinLensPreferencesBackup;
} {
  if (!rawObj || typeof rawObj !== "object" || Array.isArray(rawObj)) {
    throw new Error("Invalid backup file: Payload must be a JSON object.");
  }

  let version = rawObj.backupVersion || 1;
  let rawTables: Record<string, any[]> = {};
  let rawPrefs: FinLensPreferencesBackup = {};

  if (rawObj.format === BACKUP_FORMAT_NAME && rawObj.data) {
    rawTables = rawObj.data.tables || {};
    rawPrefs = rawObj.data.preferences || {};
  } else if (rawObj.data && rawObj.data.tables) {
    // Structured data
    rawTables = rawObj.data.tables;
    rawPrefs = rawObj.data.preferences || {};
  } else {
    // Legacy flat structure where tables were at the root of the object
    rawTables = rawObj;
    version = 0; // mark as legacy
  }

  const normalizedTables: FinLensTablesBackup = {
    transactions: Array.isArray(rawTables.transactions) ? rawTables.transactions : [],
    people: Array.isArray(rawTables.people) ? rawTables.people : [],
    loans: Array.isArray(rawTables.loans) || Array.isArray(rawTables.debts) 
      ? (rawTables.loans || rawTables.debts) 
      : [],
    recurringItems: Array.isArray(rawTables.recurringItems) ? rawTables.recurringItems : [],
    accounts: Array.isArray(rawTables.accounts) ? rawTables.accounts : [],
    budgets: Array.isArray(rawTables.budgets) ? rawTables.budgets : [],
    categories: Array.isArray(rawTables.categories) ? rawTables.categories : [],
    recurringRules: Array.isArray(rawTables.recurringRules) ? rawTables.recurringRules : [],
    reminders: Array.isArray(rawTables.reminders) ? rawTables.reminders : [],
    tags: Array.isArray(rawTables.tags) ? rawTables.tags : [],
    attachments: Array.isArray(rawTables.attachments) ? rawTables.attachments : [],
    savingsGoals: Array.isArray(rawTables.savingsGoals) ? rawTables.savingsGoals : [],
    investments: Array.isArray(rawTables.investments) ? rawTables.investments : [],
    learningCorrections: Array.isArray(rawTables.learningCorrections) ? rawTables.learningCorrections : [],
    recurringOccurrences: Array.isArray(rawTables.recurringOccurrences) ? rawTables.recurringOccurrences : [],
    groups: Array.isArray(rawTables.groups) ? rawTables.groups : [],
    peopleAgreements: Array.isArray(rawTables.peopleAgreements) ? rawTables.peopleAgreements : [],
    peopleRepayments: Array.isArray(rawTables.peopleRepayments) ? rawTables.peopleRepayments : [],
    debtRepayments: Array.isArray(rawTables.debtRepayments) ? rawTables.debtRepayments : [],
    savingsContributions: Array.isArray(rawTables.savingsContributions) ? rawTables.savingsContributions : [],
    formConfigs: Array.isArray(rawTables.formConfigs) ? rawTables.formConfigs : [],
    financialNotes: Array.isArray(rawTables.financialNotes) ? rawTables.financialNotes : [],
    auditLogs: Array.isArray(rawTables.auditLogs) ? rawTables.auditLogs : [],
    notificationRecords: Array.isArray(rawTables.notificationRecords) ? rawTables.notificationRecords : [],
  };

  return {
    version,
    tables: normalizedTables,
    preferences: rawPrefs,
  };
}

/**
 * Restores a complete FinLens JSON backup atomically into IndexedDB & localStorage.
 * Rebuilds derived balances and triggers application events.
 */

export async function restoreFinLensBackup(fileContent: string): Promise<ImportSummary> {
  let jsonString = fileContent;
  
  // Try to detect hidden FinLens backup payload in CSV or PDF
  const marker = "FINLENS_BACKUP:";
  const markerIndex = fileContent.indexOf(marker);
  
  if (markerIndex !== -1) {
    const base64Str = fileContent.slice(markerIndex + marker.length).trim().split(/\r|\n/)[0];
    try {
      jsonString = decodeURIComponent(escape(atob(base64Str)));
    } catch(e) {
      console.error("Failed to decode hidden backup payload", e);
      // Fallback to original
    }
  }

  let parsedRaw: any;

  try {
    parsedRaw = JSON.parse(jsonString);
  } catch (err: any) {
    throw new Error(`Failed to parse backup JSON file: ${err?.message || "Invalid JSON syntax"}`);
  }

  const { version, tables, preferences } = normalizeAndValidateBackup(parsedRaw);

  const collectionsSummary: Record<string, number> = {};
  let totalImported = 0;

  // Execute atomic replacement inside a single Dexie transaction
  const tableObjects = ALL_TABLE_KEYS.map((k) => db.table(k));
  
  await db.transaction("rw", tableObjects, async () => {
    for (const tableKey of ALL_TABLE_KEYS) {
      const records = tables[tableKey] || [];
      const table = db.table(tableKey);
      
      // Clear existing records to avoid stale orphaned data
      await table.clear();
      
      if (records.length > 0) {
        // Bulk insert restored records
        await table.bulkPut(records);
      }
      
      collectionsSummary[tableKey] = records.length;
      totalImported += records.length;
    }
  });

  // Restore user preferences
  const preferencesRestored: string[] = [];

  if (preferences.preferredLocalName !== undefined && preferences.preferredLocalName !== null) {
    localStorage.setItem("preferredLocalName", preferences.preferredLocalName);
    preferencesRestored.push("Display Name");
  }

  if (preferences.preferredLocalAvatar !== undefined && preferences.preferredLocalAvatar !== null) {
    localStorage.setItem("preferredLocalAvatar", preferences.preferredLocalAvatar);
    preferencesRestored.push("Avatar");
  }

  if (preferences.appPin !== undefined) {
    if (preferences.appPin) {
      localStorage.setItem("app_pin", preferences.appPin);
    } else {
      localStorage.removeItem("app_pin");
    }
    preferencesRestored.push("App Lock PIN");
  }

  if (preferences.theme) {
    localStorage.setItem("finlens-ui-theme", preferences.theme);
    preferencesRestored.push("Theme Preference");
  }

  if (preferences.notificationSettings) {
    localStorage.setItem("finlens_notification_settings", JSON.stringify(preferences.notificationSettings));
    preferencesRestored.push("Notification Settings");
    window.dispatchEvent(
      new CustomEvent("notification_settings_updated", { detail: preferences.notificationSettings })
    );
  }

  if (preferences.archivedNotifications) {
    localStorage.setItem(
      "finlens_archived_notifications",
      JSON.stringify(preferences.archivedNotifications)
    );
    preferencesRestored.push("Archived Notifications");
  }

  // Normalize any legacy backup records safely into the v13 standalone schema
  try {
    localStorage.removeItem("finlens_schema_migration_v13");
    await DatabaseMigrationService.migrateIfNeeded();
  } catch (err) {
    console.warn("[Backup Restore] Error migrating restored backup records:", err);
  }

  // Dispatch events so React UI & theme update live
  window.dispatchEvent(new Event("storage"));
  window.dispatchEvent(new CustomEvent("theme-change"));
  window.dispatchEvent(new CustomEvent("trigger-sync"));

  return {
    success: true,
    backupVersion: version,
    totalImportedRecords: totalImported,
    collections: collectionsSummary,
    preferencesRestored,
    message: `Successfully restored ${totalImported} records across ${Object.keys(collectionsSummary).length} data collections.`,
  };
}

/**
 * Clears all persistent FinLens data and settings safely.
 */
export async function resetFinLensData(): Promise<void> {
  const tableObjects = ALL_TABLE_KEYS.map((k) => db.table(k));
  
  await db.transaction("rw", tableObjects, async () => {
    for (const tableKey of ALL_TABLE_KEYS) {
      await db.table(tableKey).clear();
    }
  });

  localStorage.removeItem("preferredLocalName");
  localStorage.removeItem("preferredLocalAvatar");
  localStorage.removeItem("app_pin");
  localStorage.removeItem("finlens-ui-theme");
  localStorage.removeItem("finlens_notification_settings");
  localStorage.removeItem("finlens_archived_notifications");

  window.dispatchEvent(new Event("storage"));
  window.dispatchEvent(new CustomEvent("theme-change"));
  window.dispatchEvent(new CustomEvent("trigger-sync"));
}

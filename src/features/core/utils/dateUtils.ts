export const DateUtils = {
  /**
   * Returns the user's current device timezone as an IANA timezone string.
   */
  getDeviceTimezone(): string {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  },

  /**
   * Returns the current absolute instant in time as an ISO string (UTC).
   */
  getNow(): string {
    return new Date().toISOString();
  },

  /**
   * Safely serializes a YYYY-MM-DD string into the database (TYPE B).
   */
  serializeDateOnly(dateString: string | undefined): string | undefined {
    if (!dateString) return undefined;
    if (dateString.includes("T")) {
      return dateString.split("T")[0];
    }
    return dateString;
  },

  /**
   * Parses a stored date string and returns exactly the YYYY-MM-DD portion (TYPE B).
   * Supports both legacy strings and absolute (Z) strings safely.
   */
  getCalendarDate(storedDate: string | undefined): string {
    if (!storedDate) return "";
    
    // If it's a true absolute instant, parse it securely into local time boundary
    if (storedDate.endsWith("Z")) {
      const d = new Date(storedDate);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    }
    
    return storedDate.split("T")[0];
  },

  /**
   * Formats a stored calendar date (TYPE B) for UI display (e.g. "Jan 25, 2025").
   * Ensures no timezone shift occurs by constructing the date at local noon.
   */
  formatDateOnly(storedDate: string | undefined, options?: Intl.DateTimeFormatOptions): string {
    if (!storedDate) return "";
    const ymd = this.getCalendarDate(storedDate);
    const [year, month, day] = ymd.split("-").map(Number);
    const d = new Date(year, month - 1, day, 12, 0, 0);
    return d.toLocaleDateString(undefined, options);
  },

  /**
   * Returns today's calendar date as YYYY-MM-DD in local time
   */
  todayCalendarDate(): string {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  },

  /**
   * Checks if a stored date is exactly Today in local time.
   */
  isToday(dateStr: string | undefined): boolean {
    if (!dateStr) return false;
    return this.getCalendarDate(dateStr) === this.todayCalendarDate();
  },

  /**
   * Checks if a stored date is exactly Yesterday in local time.
   */
  isYesterday(dateStr: string | undefined): boolean {
    if (!dateStr) return false;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
    return this.getCalendarDate(dateStr) === yStr;
  },

  /**
   * Checks if a stored date is exactly Tomorrow in local time.
   */
  isTomorrow(dateStr: string | undefined): boolean {
    if (!dateStr) return false;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const yStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    return this.getCalendarDate(dateStr) === yStr;
  },

  /**
   * Adds calendar days to a YYYY-MM-DD string and returns a new YYYY-MM-DD string.
   */
  addCalendarDays(dateStr: string, days: number): string {
    const ymd = this.getCalendarDate(dateStr);
    const [year, month, day] = ymd.split("-").map(Number);
    const d = new Date(year, month - 1, day, 12, 0, 0);
    d.setDate(d.getDate() + days);
    
    const newYear = d.getFullYear();
    const newMonth = String(d.getMonth() + 1).padStart(2, "0");
    const newDay = String(d.getDate()).padStart(2, "0");
    return `${newYear}-${newMonth}-${newDay}`;
  },

  /**
   * Adds calendar months to a YYYY-MM-DD string, clamping to the target month's last day
   * (e.g., 2025-01-31 + 1 month => 2025-02-28).
   */
  addCalendarMonths(dateStr: string, months: number): string {
    const ymd = this.getCalendarDate(dateStr);
    const [year, month, day] = ymd.split("-").map(Number);
    const targetMonthZeroIndexed = month - 1 + months;
    const targetYear = year + Math.floor(targetMonthZeroIndexed / 12);
    const normalizedMonth = ((targetMonthZeroIndexed % 12) + 12) % 12;
    const lastDayOfTargetMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
    const clampedDay = Math.min(day, lastDayOfTargetMonth);

    const mStr = String(normalizedMonth + 1).padStart(2, "0");
    const dStr = String(clampedDay).padStart(2, "0");
    return `${targetYear}-${mStr}-${dStr}`;
  },

  /**
   * Advances from an anchor YYYY-MM-DD by N months while preserving the anchor day
   * whenever the target month has enough days (Jan 31 -> Feb 28 -> Mar 31).
   */
  addCalendarMonthsPreserveDay(anchorDateStr: string, monthsOffset: number): string {
    return this.addCalendarMonths(anchorDateStr, monthsOffset);
  },

  /**
   * Adds calendar years to a YYYY-MM-DD string and returns a new YYYY-MM-DD string.
   */
  addCalendarYears(dateStr: string, years: number): string {
    const ymd = this.getCalendarDate(dateStr);
    const [year, month, day] = ymd.split("-").map(Number);
    const d = new Date(year + years, month - 1, day, 12, 0, 0);
    
    const newYear = d.getFullYear();
    const newMonth = String(d.getMonth() + 1).padStart(2, "0");
    const newDay = String(d.getDate()).padStart(2, "0");
    return `${newYear}-${newMonth}-${newDay}`;
  },

  /**
   * Serializes a datetime-local input string (YYYY-MM-DDTHH:mm) into an absolute UTC instant.
   * If it's already an absolute instant, keeps it.
   * (TYPE A timestamp creation)
   */
  serializeLocalTimestamp(dateTimeStr: string | undefined): string | undefined {
    if (!dateTimeStr) return undefined;
    
    // If it's already absolute (ends with Z), just return it
    if (dateTimeStr.endsWith('Z')) {
        return dateTimeStr;
    }
    
    // If it's date-only, treat it as midnight local time
    if (!dateTimeStr.includes("T")) {
        return new Date(`${dateTimeStr}T00:00:00`).toISOString();
    }
    
    // If it's a standard datetime-local input (no Z), parsing it will interpret it in local time natively!
    // Then we just convert it to ISO string to save as absolute UTC.
    return new Date(dateTimeStr).toISOString();
  },

  /**
   * Converts any stored date/timestamp into a format suitable for <input type="datetime-local">
   * which requires YYYY-MM-DDTHH:mm exactly in local time.
   */
  getLocalDatetimeInput(storedDate: string | undefined): string {
    if (!storedDate) return "";
    
    if (storedDate.endsWith('Z')) {
        // Absolute instant -> format to local YYYY-MM-DDTHH:mm
        const d = new Date(storedDate);
        return new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
    }
    
    if (!storedDate.includes("T")) {
        return `${storedDate}T00:00`;
    }
    
    // Legacy support
    return storedDate.slice(0, 16);
  },

  /**
   * Formats a local timestamp for UI display (TYPE A).
   * Safely handles absolute Z strings and legacy local-floating strings.
   */
  formatLocalTimestamp(storedDate: string | undefined, options?: Intl.DateTimeFormatOptions): string {
    if (!storedDate) return "";
    
    // Fallback to formatDateOnly if no time component
    if (!storedDate.includes("T")) {
        return this.formatDateOnly(storedDate, options);
    }
    
    // If absolute instant, simply let JS use the device local timezone
    if (storedDate.endsWith('Z')) {
        return new Date(storedDate).toLocaleString(undefined, options);
    }
    
    // Legacy support: explicit parse without timezone shift
    const [datePart, timePart] = storedDate.split("T");
    const [year, month, day] = datePart.split("-").map(Number);
    const [hours, minutes] = timePart.split(":").map(Number);
    
    const d = new Date(year, month - 1, day, hours || 0, minutes || 0, 0);
    return d.toLocaleString(undefined, options);
  },

  /**
   * Standardized Relative Formatting (e.g., "Today · 8:43 PM", "Yesterday · 6:20 PM", "Aug 10 · 8:43 PM").
   */
  formatRelativeDate(storedDate: string | undefined): string {
    if (!storedDate) return "";
    
    const hasTime = storedDate.includes("T");
    let timeStr = "";
    
    if (hasTime) {
      timeStr = this.formatLocalTimestamp(storedDate, { hour: "numeric", minute: "2-digit" });
    }
    
    const calendarStr = this.getCalendarDate(storedDate);
    
    let dateStr = "";
    if (this.isToday(calendarStr)) {
      dateStr = "Today";
    } else if (this.isYesterday(calendarStr)) {
      dateStr = "Yesterday";
    } else if (this.isTomorrow(calendarStr)) {
      dateStr = "Tomorrow";
    } else {
      dateStr = this.formatDateOnly(storedDate, { month: "short", day: "numeric", year: "numeric" });
    }
    
    if (hasTime) {
      return `${dateStr} · ${timeStr}`;
    }
    
    return dateStr;
  }
};

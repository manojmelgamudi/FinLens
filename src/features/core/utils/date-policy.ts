export function getLocalTodayDate(): string {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .split("T")[0];
}

export function isFutureDate(date: string | number | Date): boolean {
  if (!date) return false;
  
  let inputDate: Date;
  
  if (typeof date === 'number') {
    inputDate = new Date(date);
  } else if (typeof date === 'string') {
    // Check if it's already an ISO string
    if (date.includes('T')) {
      inputDate = new Date(date);
    } else {
      // It's a YYYY-MM-DD date, we should append T00:00:00 to parse in local time
      // or we can just parse it directly. new Date("YYYY-MM-DD") uses UTC.
      // We want to compare the calendar days.
      inputDate = new Date(`${date}T00:00:00`);
    }
  } else {
    inputDate = date;
  }

  // Convert input to local YYYY-MM-DD
  const inputLocalStr = new Date(inputDate.getTime() - inputDate.getTimezoneOffset() * 60000)
    .toISOString()
    .split("T")[0];

  const todayStr = getLocalTodayDate();

  return inputLocalStr > todayStr;
}

export function validateCompletedTransactionDate(date: string | number | Date) {
  if (isFutureDate(date)) {
    throw new Error("Transaction date cannot be in the future.");
  }
}

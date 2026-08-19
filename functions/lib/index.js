"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkUpcomingPaymentsAndNotify = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
admin.initializeApp();
const db = admin.firestore();
exports.checkUpcomingPaymentsAndNotify = functions.pubsub
    .schedule("every 1 hours")
    .onRun(async (context) => {
    console.log("Running scheduled notification check...");
    const usersSnapshot = await db.collection("users").get();
    for (const userDoc of usersSnapshot.docs) {
        const uid = userDoc.id;
        // Check if user has FCM tokens
        const tokensSnapshot = await db.collection(`users/${uid}/fcmTokens`).get();
        if (tokensSnapshot.empty) {
            continue;
        }
        const tokens = tokensSnapshot.docs.map((doc) => doc.id);
        await evaluateUserNotifications(uid, tokens);
    }
    return null;
});
async function evaluateUserNotifications(uid, tokens) {
    const now = new Date();
    // We should do this in user's timezone if possible, but for now UTC/server time is used.
    // The app currently uses local time. Since server is UTC, we might be off by a few hours. 
    // Let's use simple UTC for dates, but ideally we'd store user timezone.
    // Let's offset by roughly assuming standard local time or just use UTC day.
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const upcomingItems = await getUpcomingItems(uid, today, now);
    for (const item of upcomingItems) {
        // We send two types of notifications: 1 day before, and same day
        let shouldSend = false;
        let notifType = "";
        if (item.daysRemaining === 1) {
            shouldSend = true;
            notifType = "reminder_1d";
        }
        else if (item.daysRemaining === 0) {
            // Same day. Check if we are within ~4 hours of due time.
            // If it's a date-only (no time), fallback to noon (12 PM UTC).
            let dueTime = item.dueDate.getTime();
            // If it's exactly midnight, it was probably date-only. We set target to 12 PM.
            if (item.dueDate.getHours() === 0 && item.dueDate.getMinutes() === 0) {
                dueTime += 12 * 60 * 60 * 1000;
            }
            const hoursUntilDue = (dueTime - now.getTime()) / (1000 * 60 * 60);
            // If we are within 4 hours, or it's already past due today
            if (hoursUntilDue <= 4 && hoursUntilDue > -12) {
                shouldSend = true;
                notifType = "reminder_today";
            }
        }
        if (shouldSend) {
            // Deduplication ID
            // item.id is like occ_123 or tx_123
            const dedupeId = `${item.id}_${notifType}`;
            const sentDocRef = db.collection(`users/${uid}/sentNotifications`).doc(dedupeId);
            const sentDoc = await sentDocRef.get();
            if (!sentDoc.exists) {
                // Send Notification
                const payload = {
                    notification: {
                        title: item.daysRemaining === 0 ? `Due Today: ${item.title}` : `Due Tomorrow: ${item.title}`,
                        body: `${item.type === "expense" ? "Payment" : "Income"} of $${item.amount.toFixed(2)} for ${item.category}`,
                    },
                    data: {
                        route: item.route,
                        type: item.type
                    }
                };
                try {
                    const response = await admin.messaging().sendEachForMulticast({
                        tokens: tokens,
                        ...payload
                    });
                    console.log(`Sent ${response.successCount} messages for ${dedupeId}`);
                    // Record sent
                    await sentDocRef.set({
                        sentAt: admin.firestore.FieldValue.serverTimestamp(),
                        itemTitle: item.title,
                        notificationType: notifType
                    });
                }
                catch (error) {
                    console.error(`Error sending push to ${uid} for ${dedupeId}`, error);
                }
            }
        }
    }
}
async function getUpcomingItems(uid, today, now) {
    const items = [];
    const [occSnap, reqSnap, txSnap] = await Promise.all([
        db.collection(`users/${uid}/recurringOccurrences`).where("isDeleted", "==", false).get(),
        db.collection(`users/${uid}/recurringItems`).where("isDeleted", "==", false).get(),
        db.collection(`users/${uid}/transactions`).where("isDeleted", "==", false).get()
    ]);
    const recurringItems = new Map();
    reqSnap.forEach((doc) => recurringItems.set(doc.id, doc.data()));
    // Occurrences
    const seenOccs = new Set();
    occSnap.forEach((doc) => {
        const o = doc.data();
        if (o.status === "paid" || o.status === "skipped")
            return;
        if (seenOccs.has(o.identity))
            return;
        seenOccs.add(o.identity);
        const item = recurringItems.get(o.recurringId);
        if (!item)
            return;
        const dueDate = new Date(o.occurrenceDate);
        // keep time if present, else zero
        const dueDateZeroed = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate());
        const daysRemaining = Math.round((dueDateZeroed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (daysRemaining >= 0 && daysRemaining <= 30) {
            items.push({
                id: `occ_${o.id}`,
                title: item.name,
                category: item.category,
                dueDate: dueDate, // keep original date object for time calc
                amount: o.amount,
                type: item.type === "recurring_income" ? "income" : "expense",
                daysRemaining,
                route: `/recurring`
            });
        }
    });
    // Transactions (Pending / Loans / EMIs)
    // Simplified version of useDynamicNotifications logic for the backend
    txSnap.forEach((doc) => {
        const t = doc.data();
        let computedDueDate = null;
        let computedAmount = t.amount;
        let computedTitle = t.category;
        if (t.isPending && t.dueDate) {
            computedDueDate = new Date(t.dueDate);
            computedTitle = t.note || t.category;
        }
        else if ((t.type === "loan_given" || t.type === "loan_received") && t.repaymentPlan) {
            // Since the logic for EMI calculation requires all transactions to sum payments,
            // we skip the complex EMI logic here for MVP unless strictly needed, OR
            // we calculate it if t.repaymentPlan.type == 'one-time'
            if (t.repaymentPlan.type === "one-time" && t.repaymentPlan.dueDate) {
                // Naive check without summing all payments (since they aren't fully synced or queried simply)
                // In a full implementation, we'd query all payments for this loanId.
                computedDueDate = new Date(t.repaymentPlan.dueDate);
                computedTitle = t.type === "loan_given" ? `Receive Repayment` : `Make Repayment`;
            }
        }
        if (computedDueDate) {
            const dueDateZeroed = new Date(computedDueDate.getFullYear(), computedDueDate.getMonth(), computedDueDate.getDate());
            const daysRemaining = Math.round((dueDateZeroed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            if (daysRemaining >= 0 && daysRemaining <= 30) {
                items.push({
                    id: `tx_${t.id}`,
                    title: computedTitle,
                    category: t.category,
                    dueDate: computedDueDate,
                    amount: computedAmount,
                    type: t.type,
                    daysRemaining,
                    route: `/transactions`
                });
            }
        }
    });
    return items;
}
//# sourceMappingURL=index.js.map
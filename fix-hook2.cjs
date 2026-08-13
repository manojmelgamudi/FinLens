const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');

code = code.replace(
  'if (goal.status === "in_progress" && goal.targetDate) {',
  'if (goal.status === "active" && goal.targetDate) {'
);

const loanBlock = `    // 4. People / Loans (Overdue, People)
    loans.forEach(loan => {
      if (loan.status === "active" && !loan.isDeleted && loan.nextDueDate) {
        const dueDate = new Date(loan.nextDueDate);
        const diffDays = Math.floor((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays < 0) {
          overdue.push({
            id: \`loan_overdue_\${loan.id}\`,
            userId: "",
            type: "people",
            priority: "critical",
            title: "Repayment Overdue",
            description: \`Repayment for \${loan.name} is overdue by \${Math.abs(diffDays)} days.\`,
            createdAt: Date.now(),
            read: readIds.has(\`loan_overdue_\${loan.id}\`),
            dismissed: false,
            archived: false,
            relatedRoute: "/people",
            // we might not have relatedEntityId to direct to person, or maybe we do?
            // Wait, we need the person ID ideally, or loan ID if we can route to loans. 
            // In Loans list we can just route to "/loans" and open loan!
            relatedEntityId: loan.id
          });
        } else if (diffDays <= 5) {
          people.push({
            id: \`loan_upcoming_\${loan.id}\`,
            userId: "",
            type: "people",
            priority: "important",
            title: "Repayment Due Soon",
            description: \`Repayment for \${loan.name} is due in \${diffDays} days.\`,
            createdAt: Date.now(),
            read: readIds.has(\`loan_upcoming_\${loan.id}\`),
            dismissed: false,
            archived: false,
            relatedRoute: "/loans",
            relatedEntityId: loan.id
          });
        }
      }
    });`;

const newLoanBlock = `    // 4. People / Loans (Overdue, People)
    transactions.forEach(tx => {
      if ((tx.type === "loan_given" || tx.type === "loan_received") && !tx.isDeleted && tx.dueDate) {
        const dueDate = new Date(tx.dueDate.split("T")[0]);
        const diffDays = Math.floor((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        const personName = people.find(p => p.id === tx.personId)?.name || tx.category || "Loan";
        if (diffDays < 0) {
          overdue.push({
            id: \`loan_overdue_\${tx.id}\`,
            userId: "",
            type: "people",
            priority: "critical",
            title: "Repayment Overdue",
            description: \`Repayment for \${personName} is overdue by \${Math.abs(diffDays)} days.\`,
            createdAt: Date.now(),
            read: readIds.has(\`loan_overdue_\${tx.id}\`),
            dismissed: false,
            archived: false,
            relatedRoute: tx.loanId ? "/loans" : "/people",
            relatedEntityId: tx.loanId || tx.personId
          });
        } else if (diffDays <= 5) {
          people.push({
            id: \`loan_upcoming_\${tx.id}\`,
            userId: "",
            type: "people",
            priority: "important",
            title: "Repayment Due Soon",
            description: \`Repayment for \${personName} is due in \${diffDays === 0 ? "today" : diffDays + " days"}.\`,
            createdAt: Date.now(),
            read: readIds.has(\`loan_upcoming_\${tx.id}\`),
            dismissed: false,
            archived: false,
            relatedRoute: tx.loanId ? "/loans" : "/people",
            relatedEntityId: tx.loanId || tx.personId
          });
        }
      }
    });`;

code = code.replace(loanBlock, newLoanBlock);

fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);

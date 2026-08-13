const fs = require('fs');
let code = fs.readFileSync('src/features/savings/pages/SavingsGoals.tsx', 'utf-8');

code = code.replace(
  '              </div>{" "}\n            </div>{" "}\n          </div>{" "}\n        </div>',
  `              </div>{" "}
            </div>{" "}
            <div className="p-5 border-t border-border bg-surface/80 backdrop-blur-md pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
              <div className="flex space-x-3">
                <button
                  onClick={() => handleOpenEditGoal(selectedGoal)}
                  className="flex-1 bg-surface border border-border text-text-primary py-4 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                >
                  <Edit3 size={20} className="mr-2" /> Edit
                </button>
                {showConfirmGoalDelete ? (
                  <button
                    onClick={() => handleDeleteGoal(selectedGoal)}
                    className="flex-1 bg-danger text-white py-4 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                  >
                    Confirm Delete
                  </button>
                ) : (
                  <button
                    onClick={() => setShowConfirmGoalDelete(true)}
                    className="flex-1 bg-danger-bg text-danger py-4 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                  >
                    <Trash2 size={20} className="mr-2" /> Delete
                  </button>
                )}
              </div>
            </div>
          </div>{" "}
        </div>`
);

fs.writeFileSync('src/features/savings/pages/SavingsGoals.tsx', code);

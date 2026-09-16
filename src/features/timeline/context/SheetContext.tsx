import React, { createContext, useContext, useState } from "react";
import { AddSheet } from "@/src/features/timeline/components/AddSheet";
import { PeopleTransactionSheet } from "@/src/features/people/components/PeopleTransactionSheet";
import { CreateGroupSheet } from "@/src/features/people/components/CreateGroupSheet";
import { PeopleAddMenuSheet } from "@/src/features/people/components/PeopleAddMenuSheet";

interface SheetContextType {
  openAddSheet: () => void;
  closeAddSheet: () => void;
  openPersonTxSheet: () => void;
  openPeopleAddMenu: () => void;
  openCreateGroupSheet: () => void;
}
const SheetContext = createContext<SheetContextType | undefined>(undefined);
import { useHardwareBack } from "@/src/features/core/hooks/useHardwareBack";

export function SheetProvider({ children }: { children: React.ReactNode }) {
  const [isAddSheetOpen, setIsAddSheetOpen] = useState(false);
  const [isPersonTxSheetOpen, setIsPersonTxSheetOpen] = useState(false);
  const [isPeopleAddMenuOpen, setIsPeopleAddMenuOpen] = useState(false);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);

  useHardwareBack(isAddSheetOpen, () => setIsAddSheetOpen(false));
  useHardwareBack(isPersonTxSheetOpen, () => setIsPersonTxSheetOpen(false));
  useHardwareBack(isPeopleAddMenuOpen, () => setIsPeopleAddMenuOpen(false));
  useHardwareBack(isCreateGroupOpen, () => setIsCreateGroupOpen(false));

  return (
    <SheetContext.Provider
      value={{
        openAddSheet: () => setIsAddSheetOpen(true),
        closeAddSheet: () => setIsAddSheetOpen(false),
        openPersonTxSheet: () => {
          setIsAddSheetOpen(false);
          setIsPersonTxSheetOpen(true);
        },
        openPeopleAddMenu: () => {
          setIsAddSheetOpen(false);
          setIsPeopleAddMenuOpen(true);
        },
        openCreateGroupSheet: () => {
          setIsAddSheetOpen(false);
          setIsCreateGroupOpen(true);
        },
      }}
    >
      {" "}
      {children}{" "}
      <AddSheet
        isOpen={isAddSheetOpen}
        onClose={() => setIsAddSheetOpen(false)}
      />{" "}
      <PeopleTransactionSheet
        isOpen={isPersonTxSheetOpen}
        onClose={() => setIsPersonTxSheetOpen(false)}
      />{" "}
      <PeopleAddMenuSheet
        isOpen={isPeopleAddMenuOpen}
        onClose={() => setIsPeopleAddMenuOpen(false)}
        onSelectPerson={() => setIsPersonTxSheetOpen(true)}
        onSelectGroup={() => setIsCreateGroupOpen(true)}
      />
      <CreateGroupSheet
        isOpen={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
      />
    </SheetContext.Provider>
  );
}
export function useSheet() {
  const context = useContext(SheetContext);
  if (!context) throw new Error("Missing SheetProvider");
  return context;
}

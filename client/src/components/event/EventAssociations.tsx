import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import type { BoardItem, ProjectMember } from "./types"

type EventAssociationsProps = {
  boardItems: BoardItem[]
  members: ProjectMember[]
  selectedBoardItemIds: number[]
  selectedMemberIds: string[]
  onBoardItemIdsChange: (ids: number[]) => void
  onMemberIdsChange: (ids: string[]) => void
  membersError: string | null
  comboboxContainer: HTMLElement | null
}

export default function EventAssociations({
  boardItems,
  members,
  selectedBoardItemIds,
  selectedMemberIds,
  onBoardItemIdsChange,
  onMemberIdsChange,
  membersError,
  comboboxContainer,
}: EventAssociationsProps) {
  return (
    <>
      <div>
        <label htmlFor="associate-board-items" className="mb-1 block text-sm font-medium">Associate board items</label>
        <Combobox
          items={boardItems.map((item) => item.id)}
          value={selectedBoardItemIds}
          onValueChange={(ids) => onBoardItemIdsChange(ids as number[])}
          multiple
          itemToStringLabel={(id: number) => {
            const item = boardItems.find(({ id: itemId }) => itemId === id)
            return item ? `${item.text} (${item.section.replace("_", " ")})` : String(id)
          }}
        >
          <ComboboxInput id="associate-board-items" placeholder="Select board items" showTrigger className="w-full" />
          <ComboboxContent container={comboboxContainer}>
            <ComboboxEmpty>No board items found.</ComboboxEmpty>
            <ComboboxList>{(id: number) => {
              const item = boardItems.find(({ id: itemId }) => itemId === id)
              return item ? <ComboboxItem key={item.id} value={item.id}>{item.text} ({item.section.replace("_", " ")})</ComboboxItem> : null
            }}</ComboboxList>
          </ComboboxContent>
        </Combobox>
      </div>

      <div>
        <label htmlFor="invite-members" className="mb-1 block text-sm font-medium">Invite members</label>
        <Combobox
          items={members.map(({ userId }) => userId)}
          value={selectedMemberIds}
          onValueChange={(ids) => onMemberIdsChange(ids as string[])}
          multiple
          itemToStringLabel={(userId: string) => members.find(({ userId: id }) => id === userId)?.name ?? userId}
        >
          <ComboboxInput id="invite-members" placeholder="Select members" showTrigger className="w-full" />
          <ComboboxContent container={comboboxContainer}>
            <ComboboxEmpty>{membersError ?? "No project members found."}</ComboboxEmpty>
            <ComboboxList>{(userId: string) => {
              const member = members.find(({ userId: id }) => id === userId)
              return member ? <ComboboxItem key={member.userId} value={member.userId}>{member.name} ({member.email})</ComboboxItem> : null
            }}</ComboboxList>
          </ComboboxContent>
        </Combobox>
        {membersError && <p className="mt-1 text-sm text-destructive">{membersError}</p>}
      </div>
    </>
  )
}

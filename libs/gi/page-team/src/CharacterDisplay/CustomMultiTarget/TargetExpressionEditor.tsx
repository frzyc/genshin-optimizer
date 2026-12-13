import { clamp, range } from '@genshin-optimizer/common/util'
import type {
  AddressItemTypesMap,
  CustomFunction,
  CustomFunctionArgument,
  ExpressionUnit,
  ItemAddress,
} from '@genshin-optimizer/gi/db'
import { itemAddressValue, itemPartFinder } from '@genshin-optimizer/gi/db'
import { Box } from '@mui/material'
import type { Dispatch, SetStateAction } from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import AddItemsPanel from './AddItemsPanel'
import ExpressionDisplay from './ExpressionDisplay'
import ItemConfigPanel from './ItemConfigPanel'

function isEqual(a: any, b: any) {
  return JSON.stringify(a) === JSON.stringify(b)
}

function assertNever(_: never) {}

/** Selected item address */
function useSIA(address?: ItemAddress) {
  const [sia, _setSIA] = useState<ItemAddress>(address)
  const oldSIA = useMemo(() => (sia ? { ...sia } : undefined), [sia])

  const setSIA: Dispatch<SetStateAction<ItemAddress>> = useCallback(
    (arg: ItemAddress | ((address: ItemAddress) => ItemAddress)) => {
      if (arg instanceof Function) arg = arg(oldSIA ? { ...oldSIA } : undefined)
      if (!arg) return _setSIA(undefined)
      if (oldSIA && isEqual(oldSIA, arg)) return
      _setSIA({ ...arg })
    },
    [oldSIA]
  )

  return [sia, setSIA] as const
}

export interface ExpressionContent {
  expression: ExpressionUnit[]
  functions: CustomFunction[]
}

// The functions below modify the given copy of the content

function setItem<T extends AddressItemTypesMap>(
  { expression, functions }: ExpressionContent,
  address: T[0],
  arg: Partial<T[1]> | ((item: T[1]) => T[1])
) {
  const item = itemAddressValue<T>(expression, functions, address)
  if (!item) return
  const newItem = {
    ...item,
    ...(arg instanceof Function ? arg(item) : arg),
  }
  if (address.type === 'function') {
    functions[address.layer] = newItem as CustomFunction
  } else if (address.type === 'argument') {
    functions[address.layer].args[address.index] =
      newItem as CustomFunctionArgument
  } else if (address.type === 'unit') {
    const units = functions[address.layer]?.expression ?? expression
    units[address.index] = newItem as ExpressionUnit
  } else {
    assertNever(address)
  }
}

function addItem<T extends AddressItemTypesMap>(
  { expression, functions }: ExpressionContent,
  address: T[0],
  item: T[1]
) {
  const layer = clamp(address.layer, 0, functions.length)
  if (address.type === 'function') {
    functions.splice(layer, 0, item as CustomFunction)
  } else if (address.type === 'argument') {
    const args = functions[layer]?.args
    if (!args) return
    const index = clamp(address.index, 0, args.length)
    args.splice(index, 0, item as CustomFunctionArgument)
  } else if (address.type === 'unit') {
    const units = functions[layer]?.expression ?? expression
    const index = clamp(address.index, 0, units.length)
    units.splice(index, 0, item as ExpressionUnit)
  } else {
    assertNever(address)
  }
}

function removeItem(
  { expression, functions }: ExpressionContent,
  address: NonNullable<ItemAddress>
) {
  if (address.type === 'function') {
    functions.splice(address.layer, 1)
  } else if (address.type === 'argument') {
    functions[address.layer]?.args.splice(address.index, 1)
  } else if (address.type === 'unit') {
    const units = functions[address.layer]?.expression ?? expression
    units.splice(address.index, 1)
  } else {
    assertNever(address)
  }
}

export default function TargetExpressionEditor({
  expression: _expression,
  functions: _functions,
  editContent,
}: {
  expression?: ExpressionUnit[]
  functions?: CustomFunction[]
  /** `edit` gets a copy of the latest content to modify in place */
  editContent: (edit: (content: ExpressionContent) => void) => void
}) {
  const [expression, functions] = useMemo(() => {
    return [_expression ?? [], _functions ?? []]
  }, [_expression, _functions])

  const [sia, setSIA] = useSIA()
  const [onFocused, setOnFocus] = useState(false)
  const focusToSIA = useCallback(() => setOnFocus((prev) => !prev), [])

  /** Selected item related parts addresses */
  const sirpa = useMemo(
    () => itemPartFinder(expression, functions, sia),
    [sia, expression, functions]
  )

  useEffect(() => {
    if (!itemAddressValue(expression, functions, sia)) setSIA(undefined)
  }, [expression, functions, sia, setSIA])

  const setExpressionItem = useCallback(
    <T extends AddressItemTypesMap>(
      address: T[0] | undefined,
      arg: Partial<T[1]> | ((item: T[1]) => T[1])
    ) => {
      if (!address) return
      editContent((content) => setItem<T>(content, address, arg))
    },
    [editContent]
  )

  const addExpressionItem = useCallback(
    <T extends AddressItemTypesMap>(address: T[0], item: T[1]) =>
      editContent((content) => addItem<T>(content, address, item)),
    [editContent]
  )

  const removeExpressionItem = useCallback(
    (address: ItemAddress) => {
      if (!address) return
      editContent((content) => removeItem(content, address))
    },
    [editContent]
  )

  // TODO: Drag and drop
  const moveExpressionItem = useCallback(
    <T extends ItemAddress>(from: T, to: T) => {
      if (!from || !to) return
      if (isEqual(from, to)) return
      editContent((content) => {
        const item = itemAddressValue(
          content.expression,
          content.functions,
          from
        )
        if (!item) return
        // Only functions have arguments, the main expression does not
        if (to.type === 'argument' && !content.functions[to.layer]) return
        removeItem(content, from)
        addItem(content, to, item)
      })
    },
    [editContent]
  )

  /** Set undefined if the same item is clicked again */
  const re_setSIA = useCallback(
    (address: ItemAddress | ((address: ItemAddress) => ItemAddress)) => {
      setSIA((prev) => {
        if (address instanceof Function) address = address(prev)
        if (!address) return undefined
        if (prev && isEqual(prev, address)) return undefined
        return address
      })
    },
    [setSIA]
  )

  const expressionDisplays = useMemo(
    () =>
      range(0, functions.length).map((layer) => (
        <ExpressionDisplay
          key={layer}
          expression={expression}
          functions={functions}
          layer={layer}
          sia={sia}
          setSIA={re_setSIA}
          sirpa={sirpa}
          onFocused={onFocused}
        />
      )),
    [expression, functions, onFocused, re_setSIA, sia, sirpa]
  )

  const itemConfigPanel = useMemo(() => {
    if (!sia) return null
    const item = itemAddressValue(expression, functions, sia)
    if (!item) return null
    return (
      <ItemConfigPanel
        item={item}
        setItem={setExpressionItem}
        removeItem={removeExpressionItem}
        moveItem={moveExpressionItem}
        addItem={addExpressionItem}
        sia={sia}
        sirpa={sirpa}
        functions={functions}
        expression={expression}
        setSIA={setSIA}
        focusToSIA={focusToSIA}
      />
    )
  }, [
    addExpressionItem,
    expression,
    focusToSIA,
    functions,
    moveExpressionItem,
    removeExpressionItem,
    setExpressionItem,
    setSIA,
    sia,
    sirpa,
  ])

  return (
    <>
      <AddItemsPanel
        functions={functions}
        sia={sia}
        setSIA={setSIA}
        addItem={addExpressionItem}
      />
      <Box display="flex" flexDirection="column" gap={1} pb={'60vh'}>
        {expressionDisplays}
      </Box>
      {itemConfigPanel}
    </>
  )
}

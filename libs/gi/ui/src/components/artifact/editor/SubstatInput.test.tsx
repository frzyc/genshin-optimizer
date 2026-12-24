// @vitest-environment jsdom
import { cachedArtifact } from '@genshin-optimizer/gi/db'
import type { IArtifact } from '@genshin-optimizer/gi/good'
import { artDisplayValue, getSubstatRolls } from '@genshin-optimizer/gi/util'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode, useReducer } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { artifactReducer } from './ArtifactReducer'
import { SubstatInput } from './SubstatInput'

const initialArtifact: IArtifact = {
  setKey: 'GladiatorsFinale',
  rarity: 5,
  level: 0,
  slotKey: 'flower',
  mainStatKey: 'hp',
  location: '',
  lock: false,
  substats: [
    { key: 'critRate_', value: 3.9 },
    { key: 'critDMG_', value: 7.8 },
    { key: 'atk_', value: 5.8 },
    { key: 'def_', value: 7.3 },
  ],
}

function EditorHarness({ initial }: { initial: IArtifact }) {
  const [artifact, dispatch] = useReducer(artifactReducer, initial)
  const result = artifact && cachedArtifact(artifact, 'test')
  const cached = result?.artifact
  return (
    <>
      <button
        type="button"
        onClick={() =>
          dispatch({
            type: 'substat',
            index: 0,
            substat: { key: 'critRate_', value: 4.7 },
          })
        }
      >
        Edit first
      </button>
      <button
        type="button"
        onClick={() => dispatch({ type: 'update', artifact: { level: 1 } })}
      >
        Level 1
      </button>
      <button
        type="button"
        onClick={() => dispatch({ type: 'update', artifact: { level: 4 } })}
      >
        Level 4
      </button>
      <output data-testid="artifact">{JSON.stringify(artifact)}</output>
      <output data-testid="errors">{JSON.stringify(result?.errors)}</output>
      <SubstatInput
        index={3}
        artifact={cached}
        setSubstat={(index, substat, unactivated) =>
          dispatch({
            type: unactivated ? 'unactivatedSubstat' : 'substat',
            index,
            substat,
          })
        }
        setInitialSubstatValue={(index, value) =>
          dispatch({ type: 'initialValue', index, value })
        }
        onChange={(index, substat, checked) =>
          dispatch({
            type: checked ? 'unactivatedSubstat' : 'substat',
            index,
            substat,
          })
        }
      />
    </>
  )
}

function currentArtifact(): IArtifact {
  return JSON.parse(screen.getByTestId('artifact').textContent!)
}

describe('fourth substat checkbox', () => {
  afterEach(cleanup)

  it('automatically records a single unactivated roll on the correct line', () => {
    render(
      <StrictMode>
        <EditorHarness
          initial={{
            ...initialArtifact,
            substats: [
              ...initialArtifact.substats.slice(0, 3),
              { key: '', value: 0 },
            ],
            unactivatedSubstats: [{ key: 'def_', value: 7.3 }],
          }}
        />
      </StrictMode>
    )
    expect(currentArtifact().unactivatedSubstats?.[0]).toEqual({
      key: 'def_',
      value: 7.3,
      initialValue: 7.3,
    })
    expect(currentArtifact().substats[3]).toEqual({ key: '', value: 0 })
    fireEvent.click(screen.getByRole('checkbox'))
    expect(currentArtifact().substats[3].initialValue).toBe(7.3)
  })

  it('automatically records a single active roll below level 20', () => {
    render(<EditorHarness initial={initialArtifact} />)
    expect(currentArtifact().substats[3].initialValue).toBe(7.3)
  })

  it('shows a recorded multi-roll initial indicator below level 20', () => {
    render(
      <EditorHarness
        initial={{
          ...initialArtifact,
          level: 8,
          substats: [
            ...initialArtifact.substats.slice(0, 3),
            { key: 'def_', value: 13.1, initialValue: 7.3 },
          ],
        }}
      />
    )
    expect(
      screen.getByRole('slider', { name: 'editor.substat.initialRoll' })
    ).toHaveProperty('value', '7.3')
    expect(currentArtifact().substats[3].initialValue).toBe(7.3)
  })

  it('shows the initial indicator on a lower-rarity artifact', () => {
    render(
      <EditorHarness
        initial={{
          ...initialArtifact,
          rarity: 4,
          level: 12,
          substats: [
            { key: 'critRate_', value: 3.1 },
            { key: 'critDMG_', value: 6.2 },
            { key: 'atk_', value: 4.7 },
            { key: 'def_', value: 11.1, initialValue: 5.8 },
          ],
        }}
      />
    )
    expect(
      screen.getByRole('slider', { name: 'editor.substat.initialRoll' })
    ).toHaveProperty('value', '5.8')
    expect(currentArtifact().substats[3].initialValue).toBe(5.8)
  })

  it('offers the initial roll for four-star flat HP with a total of 836', () => {
    expect(getSubstatRolls('hp', 836, 4)[0]).toHaveLength(4)
    render(
      <EditorHarness
        initial={{
          ...initialArtifact,
          rarity: 4,
          level: 16,
          slotKey: 'sands',
          mainStatKey: 'atk_',
          substats: [
            { key: 'critRate_', value: 3.1 },
            { key: 'critDMG_', value: 6.2 },
            { key: 'def_', value: 5.8 },
            { key: 'hp', value: 836 },
          ],
        }}
      />
    )
    const slider = screen.getByRole('slider', {
      name: 'editor.substat.initialRoll',
    })
    fireEvent.change(slider, { target: { value: '167' } })
    expect(currentArtifact().substats[3].initialValue).toBe(167)
  })

  it('keeps the cached total when selecting an initial roll for four-star HP%', () => {
    render(
      <EditorHarness
        initial={{
          ...initialArtifact,
          rarity: 4,
          level: 16,
          substats: [
            { key: 'critRate_', value: 3.1 },
            { key: 'critDMG_', value: 6.2 },
            { key: 'def_', value: 5.8 },
            { key: 'hp_', value: 14.5 },
          ],
        }}
      />
    )
    const slider = screen.getByRole('slider', {
      name: 'editor.substat.initialRoll',
    })
    fireEvent.change(slider, { target: { value: '3.3' } })
    const artifact = currentArtifact()
    expect(artifact.substats[3].initialValue).toBe(3.3)
    const substat = cachedArtifact(artifact, 'test').artifact.substats[3]
    expect(artDisplayValue(substat.rolls[0], '%')).toBe('3.3')
    expect(artDisplayValue(substat.accurateValue, '%')).toBe('14.5')
  })

  it('lets a multi-roll initial value be selected below level 20', () => {
    render(
      <EditorHarness
        initial={{
          ...initialArtifact,
          level: 8,
          substats: [
            ...initialArtifact.substats.slice(0, 3),
            { key: 'def_', value: 13.1 },
          ],
        }}
      />
    )
    const slider = screen.getByRole('slider', {
      name: 'editor.substat.initialRoll',
    })
    fireEvent.change(slider, { target: { value: '5.8' } })
    expect(currentArtifact().substats[3].initialValue).toBe(5.8)
    fireEvent.change(slider, { target: { value: '0' } })
    expect(currentArtifact().substats[3].initialValue).toBeUndefined()
  })

  it('preserves a recorded roll for invalid totals but clears it for a valid incompatible total', () => {
    render(
      <EditorHarness
        initial={{
          ...initialArtifact,
          level: 8,
          substats: [
            ...initialArtifact.substats.slice(0, 3),
            { key: 'def_', value: 14.6, initialValue: 7.3 },
          ],
        }}
      />
    )
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: '13.2' } })
    fireEvent.blur(input)
    expect(currentArtifact().substats[3].value).toBe(13.2)
    expect(currentArtifact().substats[3].initialValue).toBe(7.3)
    fireEvent.change(input, { target: { value: '11.7' } })
    fireEvent.blur(input)
    expect(currentArtifact().substats[3].value).toBe(11.7)
    expect(currentArtifact().substats[3].initialValue).toBeUndefined()
  })

  it('clears a roll that fits the min/max range but no actual decomposition', () => {
    render(
      <EditorHarness
        initial={{
          ...initialArtifact,
          level: 8,
          substats: [
            ...initialArtifact.substats.slice(0, 3),
            { key: 'hp_', value: 15.8, initialValue: 4.7 },
          ],
        }}
      />
    )
    expect(currentArtifact().substats[3].initialValue).toBeUndefined()
  })

  it('retains and offers an initial roll from an alternative same-length decomposition', () => {
    // The table's representative is 7.29 + 5.83, but 6.56 + 6.56
    // also displays as 13.1.
    expect(getSubstatRolls('def_', 13.1, 5)[0]).not.toContain(6.56)
    render(
      <StrictMode>
        <EditorHarness
          initial={{
            ...initialArtifact,
            level: 8,
            substats: [
              ...initialArtifact.substats.slice(0, 3),
              { key: 'def_', value: 13.1, initialValue: 6.6 },
            ],
          }}
        />
      </StrictMode>
    )
    expect(currentArtifact().substats[3].initialValue).toBe(6.6)
    const slider = screen.getByRole('slider', {
      name: 'editor.substat.initialRoll',
    })
    expect(slider).toHaveProperty('value', '6.6')
    fireEvent.change(slider, { target: { value: '0' } })
    fireEvent.change(slider, { target: { value: '5.8' } })
    fireEvent.change(slider, { target: { value: '6.6' } })
    expect(currentArtifact().substats[3].initialValue).toBe(6.6)
  })

  it('retains an initial roll from an alternative roll count', () => {
    // 20.4 can be 7.29 + 7.29 + 5.83 or four rolls of 5.10.
    expect(getSubstatRolls('def_', 20.4, 5).map((roll) => roll.length)).toEqual(
      [3, 4]
    )
    render(
      <EditorHarness
        initial={{
          ...initialArtifact,
          level: 12,
          substats: [
            ...initialArtifact.substats.slice(0, 3),
            { key: 'def_', value: 20.4, initialValue: 5.1 },
          ],
        }}
      />
    )
    expect(currentArtifact().substats[3].initialValue).toBe(5.1)
  })

  it('reports a totalRolls conflict after selecting an incompatible initial roll', () => {
    render(
      <EditorHarness
        initial={{
          ...initialArtifact,
          level: 12,
          totalRolls: 6,
          substats: [
            ...initialArtifact.substats.slice(0, 3),
            { key: 'def_', value: 20.4 },
          ],
        }}
      />
    )
    expect(screen.getByTestId('errors').textContent).toBe('[]')
    const slider = screen.getByRole('slider', {
      name: 'editor.substat.initialRoll',
    })
    fireEvent.change(slider, { target: { value: '5.1' } })
    expect(currentArtifact().substats[3].initialValue).toBe(5.1)
    expect(screen.getByTestId('errors').textContent).toContain(
      'Recorded totalRolls is 6'
    )
    fireEvent.change(slider, { target: { value: '0' } })
    expect(screen.getByTestId('errors').textContent).toBe('[]')
  })

  it.each([
    undefined,
    7,
  ])('allows the four-roll initial value when totalRolls is %s', (totalRolls) => {
    render(
      <EditorHarness
        initial={{
          ...initialArtifact,
          level: 12,
          totalRolls,
          substats: [
            ...initialArtifact.substats.slice(0, 3),
            { key: 'def_', value: 20.4 },
          ],
        }}
      />
    )
    const slider = screen.getByRole('slider', {
      name: 'editor.substat.initialRoll',
    })
    fireEvent.change(slider, { target: { value: '5.1' } })
    expect(currentArtifact().substats[3].initialValue).toBe(5.1)
    expect(screen.getByTestId('errors').textContent).toBe('[]')
  })

  it('retains a rounded flat-stat roll from an alternative decomposition', () => {
    // 54 ATK can also be four rolls of 13.62, displayed individually as 14.
    render(
      <EditorHarness
        initial={{
          ...initialArtifact,
          level: 12,
          substats: [
            ...initialArtifact.substats.slice(0, 3),
            { key: 'atk', value: 54, initialValue: 14 },
          ],
        }}
      />
    )
    expect(currentArtifact().substats[3].initialValue).toBe(14)
  })

  it('stays checked through edits and can be toggled until level 4', () => {
    render(<EditorHarness initial={initialArtifact} />)
    const checkbox = screen.getByRole('checkbox') as HTMLInputElement
    expect(checkbox.checked).toBe(false)
    fireEvent.click(checkbox)
    expect(checkbox.checked).toBe(true)
    fireEvent.click(screen.getByText('Edit first'))
    expect(checkbox.checked).toBe(true)
    fireEvent.click(screen.getByText('Level 1'))
    expect(checkbox.disabled).toBe(false)
    expect(checkbox.checked).toBe(true)
    fireEvent.click(checkbox)
    expect(checkbox.checked).toBe(false)
    expect(screen.getByRole('textbox')).toHaveProperty('value', '7.3')
    fireEvent.click(checkbox)
    expect(checkbox.checked).toBe(true)
    fireEvent.click(screen.getByText('Level 4'))
    expect(checkbox.disabled).toBe(true)
    expect(checkbox.checked).toBe(false)
    expect(screen.getByRole('textbox')).toHaveProperty('value', '7.3')
  })
})

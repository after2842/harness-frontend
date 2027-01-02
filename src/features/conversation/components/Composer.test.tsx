import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Composer } from './Composer'

describe('Composer', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('does not send on the Enter that confirms Korean IME composition', () => {
    vi.useFakeTimers()
    const onSend = vi.fn()
    render(
      <Composer
        tableId="table_launch"
        draft="안녕"
        placeholder="Message the table"
        showStop={false}
        onDraftChange={() => undefined}
        onSend={onSend}
        onStop={() => undefined}
        onClearAskOnly={() => undefined}
      />,
    )
    const field = screen.getByLabelText('Message the table')
    fireEvent.compositionStart(field)
    fireEvent.compositionEnd(field)
    fireEvent.keyDown(field, { key: 'Enter', keyCode: 13 })
    expect(onSend).not.toHaveBeenCalled()

    vi.runAllTimers()
    fireEvent.keyDown(field, { key: 'Enter', keyCode: 13 })
    expect(onSend).toHaveBeenCalledWith('안녕')
  })
})

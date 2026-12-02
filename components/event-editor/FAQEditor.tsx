'use client'

import { useState } from 'react'
import { Plus, Trash2, HelpCircle, MessageSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { fieldCls, labelCls } from '@/lib/form-styles'
import type { FAQItem } from '@/lib/types'

interface FAQEditorProps {
  faqs: FAQItem[]
  onChange: (faqs: FAQItem[]) => void
}

export function FAQEditor({ faqs, onChange }: FAQEditorProps) {
  const [items, setItems] = useState<FAQItem[]>(faqs || [])
  const [prevFaqs, setPrevFaqs] = useState(faqs)

  if (faqs !== prevFaqs) {
    setPrevFaqs(faqs)
    setItems(faqs || [])
  }

  const handleAdd = () => {
    const newItem: FAQItem = {
      id: crypto.randomUUID(),
      question: '',
      answer: '',
    }
    const updated = [...items, newItem]
    setItems(updated)
    onChange(updated)
  }

  const handleRemove = (id: string) => {
    const updated = items.filter((item) => item.id !== id)
    setItems(updated)
    onChange(updated)
  }

  const handleChange = (id: string, field: keyof FAQItem, value: string) => {
    const updated = items.map((item) =>
      item.id === id ? { ...item, [field]: value } : item
    )
    setItems(updated)
    onChange(updated)
  }

  return (
    <div className="space-y-4 rounded-xl border border-border/50 bg-card/40 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Frequently Asked Questions (FAQ)
          </h3>
          <p className="text-xs text-muted-foreground">
            Answer common attendee questions about parking, refunds, dress code, etc.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAdd}
          className="h-8 gap-1.5 text-xs shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Question
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/50 py-6 text-center text-xs text-muted-foreground">
          No FAQs added yet. Click &quot;Add Question&quot; to help attendees.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item, index) => (
            <div
              key={item.id || index}
              className="relative flex flex-col gap-3 rounded-lg border border-border/50 bg-background/60 p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-medium text-muted-foreground">
                  Question #{index + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemove(item.id)}
                  aria-label={`Remove question ${index + 1}`}
                  className="rounded p-1 text-muted-foreground hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div>
                <label className={labelCls}>
                  <HelpCircle className="mr-1 inline-block h-3 w-3" /> Question
                </label>
                <input
                  type="text"
                  value={item.question}
                  onChange={(e) => handleChange(item.id, 'question', e.target.value)}
                  placeholder="e.g. Is parking available on site?"
                  className={fieldCls}
                />
              </div>

              <div>
                <label className={labelCls}>
                  <MessageSquare className="mr-1 inline-block h-3 w-3" /> Answer
                </label>
                <textarea
                  rows={2}
                  value={item.answer}
                  onChange={(e) => handleChange(item.id, 'answer', e.target.value)}
                  placeholder="Provide clear details..."
                  className={fieldCls}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

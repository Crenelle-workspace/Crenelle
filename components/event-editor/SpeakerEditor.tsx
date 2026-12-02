'use client'

import { useState } from 'react'
import { Plus, Trash2, User, Building, Image as ImageIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { fieldCls, labelCls } from '@/lib/form-styles'
import { resolveAvatarUrl } from '@/lib/images'
import type { SpeakerInfo } from '@/lib/types'

interface SpeakerEditorProps {
  speakers: SpeakerInfo[]
  onChange: (speakers: SpeakerInfo[]) => void
}

export function SpeakerEditor({ speakers, onChange }: SpeakerEditorProps) {
  const [items, setItems] = useState<SpeakerInfo[]>(speakers || [])
  const [prevSpeakers, setPrevSpeakers] = useState(speakers)

  if (speakers !== prevSpeakers) {
    setPrevSpeakers(speakers)
    setItems(speakers || [])
  }

  const handleAdd = () => {
    const newItem: SpeakerInfo = {
      id: crypto.randomUUID(),
      name: '',
      role: '',
      company: '',
      avatar_url: '',
      bio: '',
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

  const handleChange = (id: string, field: keyof SpeakerInfo, value: string) => {
    const resolved = field === 'avatar_url' ? resolveAvatarUrl(value) : value
    const updated = items.map((item) =>
      item.id === id ? { ...item, [field]: resolved } : item
    )
    setItems(updated)
    onChange(updated)
  }

  return (
    <div className="space-y-4 rounded-xl border border-border/50 bg-card/40 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Featured Speakers &amp; Hosts
          </h3>
          <p className="text-xs text-muted-foreground">
            Showcase keynotes, panelists, and hosts on the event page.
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
          Add Speaker
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/50 py-6 text-center text-xs text-muted-foreground">
          No speakers added yet. Click &quot;Add Speaker&quot; to showcase your lineup.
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
                  Speaker #{index + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemove(item.id)}
                  aria-label={`Remove speaker ${index + 1}`}
                  className="rounded p-1 text-muted-foreground hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>
                    <User className="mr-1 inline-block h-3 w-3" /> Full Name
                  </label>
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) => handleChange(item.id, 'name', e.target.value)}
                    placeholder="e.g. Alex Morgan"
                    className={fieldCls}
                  />
                </div>

                <div>
                  <label className={labelCls}>
                    <Building className="mr-1 inline-block h-3 w-3" /> Title / Role & Company
                  </label>
                  <input
                    type="text"
                    value={item.role}
                    onChange={(e) => handleChange(item.id, 'role', e.target.value)}
                    placeholder="e.g. CEO at TechCorp"
                    className={fieldCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>
                    <ImageIcon className="mr-1 inline-block h-3 w-3" /> Photo URL
                  </label>
                  <input
                    type="text"
                    value={item.avatar_url || ''}
                    onChange={(e) => handleChange(item.id, 'avatar_url', e.target.value)}
                    placeholder="https://... or Google Drive share link"
                    className={fieldCls}
                  />
                </div>

                <div>
                  <label className={labelCls}>Brief Bio</label>
                  <textarea
                    rows={2}
                    value={item.bio || ''}
                    onChange={(e) => handleChange(item.id, 'bio', e.target.value)}
                    placeholder="Short bio or background"
                    className={fieldCls}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

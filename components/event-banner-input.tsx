'use client'

import { useState } from 'react'
import { UploadCloud, Link2, X, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { fieldCls, labelCls, hintCls } from '@/lib/form-styles'
import { toast } from 'sonner'
import { compressImageToWebP } from '@/lib/images'

interface EventBannerInputProps {
  defaultValue?: string | null
}

function getSafeSrc(url: string) {
  if (!url) return ''

  try {
    const parsed = new URL(url, window.location.origin)

    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href
    }

    // Allow local blob preview URLs created in this browser context
    if (parsed.protocol === 'blob:' && parsed.href.startsWith(`blob:${window.location.origin}/`)) {
      return parsed.href
    }
  } catch {
    return ''
  }

  return ''
}

export function EventBannerInput({ defaultValue }: EventBannerInputProps) {
  const [bannerUrl, setBannerUrl] = useState<string>(defaultValue || '')
  const [uploading, setUploading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isExternalUrl = !!(defaultValue && !defaultValue.includes('/storage/v1/object/public/banners/'))
  const [activeTab, setActiveTab] = useState<'upload' | 'url'>(isExternalUrl ? 'url' : 'upload')

  async function processFile(file: File) {
    setUploading(true)
    setError(null)

    try {
      const supabase = createClient()

      if (!file.type.startsWith('image/')) {
        throw new Error('Please select a valid image file.')
      }

      // Maximum 10MB input file size limit (compressed down to ~150KB before upload)
      if (file.size > 10 * 1024 * 1024) {
        throw new Error('Image size must be less than 10MB.')
      }

      // Compress and resize image client-side to WebP format before network transmission
      const { blob, fileName, contentType } = await compressImageToWebP(file)

      const { error: uploadError } = await supabase.storage
        .from('banners')
        .upload(fileName, blob, {
          cacheControl: '31536000, immutable',
          contentType,
          upsert: false,
        })

      if (uploadError) {
        throw uploadError
      }

      const { data: { publicUrl } } = supabase.storage
        .from('banners')
        .getPublicUrl(fileName)

      setBannerUrl(publicUrl)
      toast.success('Banner uploaded')
    } catch (err: unknown) {
      console.error('Upload error:', err)
      const msg = err instanceof Error ? err.message : 'Failed to upload image'
      setError(msg)
      toast.error(
        msg.toLowerCase().includes('bucket') || msg.toLowerCase().includes('not found')
          ? 'Upload failed. Please paste an image URL instead.'
          : `Upload error: ${msg}`
      )
      setActiveTab('url')
    } finally {
      setUploading(false)
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    await processFile(file)
  }

  function handleDragOver(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault()
    if (!uploading) {
      setIsDragging(true)
    }
  }

  function handleDragLeave() {
    setIsDragging(false)
  }

  async function handleDrop(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault()
    setIsDragging(false)
    if (uploading) return
    const file = e.dataTransfer.files?.[0]
    if (file) {
      await processFile(file)
    }
  }

  function handleRemove() {
    setBannerUrl('')
    setError(null)
  }

  return (
    <div className="flex flex-col gap-3 border border-border/50 bg-card/40 p-4 rounded-2xl">
      <input type="hidden" name="banner_url" value={bannerUrl} />
      <div className="flex items-center justify-between">
        <label className={labelCls}>Event Banner Image</label>
        {bannerUrl && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleRemove}
            className="h-7 px-2.5 font-sans text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 border border-red-500/20 rounded-full flex items-center gap-1 cursor-pointer"
          >
            <X className="h-3 w-3" />
            Clear Banner
          </Button>
        )}
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'upload' | 'url')}
        className="w-full"
      >
        <TabsList variant="line" className="grid grid-cols-2 w-full border-b border-border/40 mb-4 h-auto p-0">
          <TabsTrigger value="upload" className="w-full font-sans text-xs font-semibold px-2 sm:px-4 py-2 border-b-2 border-transparent data-[state=active]:border-copper text-center whitespace-normal sm:whitespace-nowrap cursor-pointer">
            Upload Image File
          </TabsTrigger>
          <TabsTrigger value="url" className="w-full font-sans text-xs font-semibold px-2 sm:px-4 py-2 border-b-2 border-transparent data-[state=active]:border-copper text-center whitespace-normal sm:whitespace-nowrap cursor-pointer">
            Paste Image URL
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upload" className="mt-0">
          {uploading ? (
            <div className="flex flex-col items-center justify-center border-2 border-dashed border-copper rounded-xl aspect-video w-full bg-copper/5">
              <div className="text-center flex flex-col items-center gap-3">
                <Loader2 className="h-8 w-8 text-copper animate-spin" />
                <p className="font-sans text-xs font-medium text-copper animate-pulse">
                  Uploading image…
                </p>
              </div>
            </div>
          ) : bannerUrl ? (
            <label
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={(e) => void handleDrop(e)}
              className={`relative flex border-2 aspect-video w-full overflow-hidden rounded-xl bg-stone-950/50 group cursor-pointer transition-colors ${
                isDragging ? 'border-copper bg-copper/10' : 'border-border/60'
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getSafeSrc(bannerUrl)}
                alt="Event banner preview"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div
                className={`absolute inset-0 bg-stone-950/65 flex flex-col items-center justify-center gap-2 transition-opacity duration-300 ${
                  isDragging ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                }`}
              >
                <UploadCloud className="h-8 w-8 text-white" />
                <span className="font-sans text-xs font-semibold text-white">
                  {isDragging ? 'Drop image to replace' : 'Click or drop a new image to replace'}
                </span>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                disabled={uploading}
                className="hidden"
              />
            </label>
          ) : (
            <label
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={(e) => void handleDrop(e)}
              className={`flex flex-col items-center justify-center border-2 border-dashed aspect-video w-full rounded-xl cursor-pointer transition-all group ${
                isDragging
                  ? 'border-copper bg-copper/10'
                  : 'border-border/60 hover:border-copper/60 bg-background/40 hover:bg-copper/5'
              }`}
            >
              <div className="text-center p-6 flex flex-col items-center gap-3">
                <UploadCloud className={`h-10 w-10 transition-all ${isDragging ? 'text-copper scale-105' : 'text-muted-foreground group-hover:text-copper group-hover:scale-105'}`} />
                <div className="space-y-1">
                  <p className="font-sans text-sm font-semibold text-foreground leading-snug">
                    {isDragging ? 'Drop image here to upload' : 'Drag & drop or click to upload'}
                  </p>
                  <p className="font-sans text-xs text-muted-foreground">
                    PNG, JPG, WEBP up to 10MB
                  </p>
                </div>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                disabled={uploading}
                className="hidden"
              />
            </label>
          )}
        </TabsContent>

        <TabsContent value="url" className="mt-0 space-y-3">
          <div className="flex flex-col gap-2">
            <div className="relative">
              <Link2 className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="url"
                placeholder="https://images.unsplash.com/... or similar"
                value={bannerUrl}
                onChange={(e) => setBannerUrl(e.target.value)}
                className={`${fieldCls} pl-10 h-12`}
              />
            </div>
            <p className={hintCls}>
              Paste a direct link to an image (e.g. Unsplash or Imgur).
            </p>
          </div>
        </TabsContent>
      </Tabs>

      {bannerUrl && activeTab === 'url' && (
        <div className="relative border border-border/60 rounded-xl aspect-video w-full overflow-hidden bg-stone-950/50 group mt-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={getSafeSrc(bannerUrl)}
            alt="Event banner preview"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-linear-to-t from-stone-950/80 to-transparent flex items-end p-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
            <span className="font-sans text-xs font-medium text-white">
              Banner ready
            </span>
          </div>
        </div>
      )}

      {error && (
        <p className="font-sans text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  )
}

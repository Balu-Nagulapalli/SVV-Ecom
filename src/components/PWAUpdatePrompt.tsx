import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertCircle } from 'lucide-react'

export function PWAUpdatePrompt() {
  const [needsRefresh, setNeedsRefresh] = useState(false)
  const [updateSW, setUpdateSW] = useState<((reloadPage?: boolean) => void) | null>(null)

  useEffect(() => {
    import('virtual:pwa-register').then(({ registerSW }) => {
      const sw = registerSW({
        onNeedRefresh() {
          setNeedsRefresh(true)
        },
      })
      setUpdateSW(() => sw)
    })
  }, [])

  if (!needsRefresh) return null

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 max-w-md">
      <Alert className="border-blue-500 bg-blue-50 dark:bg-blue-950">
        <AlertCircle className="h-4 w-4 text-blue-600 dark:text-blue-400" />
        <AlertDescription className="ml-2">
          <div className="space-y-2">
            <p className="font-semibold text-sm">App Update Available</p>
            <p className="text-xs text-gray-600 dark:text-gray-400">
              A new version of the app is ready. Reload to get the latest features and fixes.
            </p>
            <div className="flex gap-2 pt-2">
              <Button
                size="sm"
                variant="default"
                onClick={() => updateSW?.(true)}
                className="text-xs"
              >
                Update Now
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setNeedsRefresh(false)}
                className="text-xs"
              >
                Later
              </Button>
            </div>
          </div>
        </AlertDescription>
      </Alert>
    </div>
  )
}

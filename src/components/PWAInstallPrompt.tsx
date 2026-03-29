import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Download, X } from 'lucide-react'
import { useState } from 'react'
import { usePWAInstall } from '@/hooks/usePWAInstall'

export function PWAInstallPrompt() {
  const { isInstallable, isInstalled, promptInstall } = usePWAInstall()
  const [dismissed, setDismissed] = useState(false)

  if (!isInstallable || isInstalled || dismissed) return null

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 max-w-md">
      <Alert className="border-green-500 bg-green-50 dark:bg-green-950 shadow-lg">
        <Download className="h-4 w-4 text-green-600 dark:text-green-400" />
        <AlertDescription className="ml-2">
          <div className="space-y-2">
            <p className="font-semibold text-sm">Install App</p>
            <p className="text-xs text-gray-600 dark:text-gray-400">
              Install SVV Fancy Stores as an app for faster access and offline support.
            </p>
            <div className="flex gap-2 pt-2">
              <Button
                size="sm"
                variant="default"
                onClick={promptInstall}
                className="text-xs"
              >
                Install
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setDismissed(true)}
                className="text-xs"
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          </div>
        </AlertDescription>
      </Alert>
    </div>
  )
}

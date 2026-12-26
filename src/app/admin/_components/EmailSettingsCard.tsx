'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { adminApi } from './admin-api'

const FIELDS = [
  { name: 'smtpHost', label: 'SMTP server', type: 'text' },
  { name: 'smtpPort', label: 'Port (587 or 465)', type: 'number' },
  { name: 'username', label: 'Username', type: 'text' },
  { name: 'password', label: 'Password', type: 'password' },
  { name: 'fromAddress', label: 'Sender address', type: 'text' },
  { name: 'ownerEmail', label: 'Send new-order alerts to', type: 'email' },
  { name: 'siteUrl', label: 'Shop address for links', type: 'url' },
] as const
type Values = Partial<Record<(typeof FIELDS)[number]['name'], string>>
type Saved = { settings: { email?: (Record<string, unknown> & { hasPassword?: boolean }) | null } }

/** Mail server for order emails and password resets. The password is write-only. */
export default function EmailSettingsCard() {
  const [values, setValues] = useState<Values | null>(null)
  const [hasPassword, setHasPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const show = ({ settings: { email } }: Saved) => {
    setHasPassword(Boolean(email?.hasPassword))
    setValues(Object.fromEntries(FIELDS.map(({ name }) => [name, name === 'password' ? '' : String(email?.[name] ?? '')])))
  }

  useEffect(() => {
    adminApi<Saved>('/api/admin/settings').then(show, (e: Error) => setMessage({ ok: false, text: e.message }))
  }, [])

  const run = async (work: () => Promise<string>) => {
    setBusy(true)
    setMessage(null)
    try {
      setMessage({ ok: true, text: await work() })
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message })
    }
    setBusy(false)
  }

  const save = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const filled = Object.fromEntries(Object.entries(values ?? {}).filter(([, v]) => v !== ''))
      const smtpPort = Number(values?.smtpPort) || 587
      show(await adminApi<Saved>('/api/admin/settings', 'PUT', { email: { ...filled, smtpPort, smtpSecure: smtpPort === 465 } }))
      return 'Saved. Send a test email to check it.'
    })
  }

  return (
    <Card className="border-[#E6DAC4] bg-white shadow-xs">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold text-[#5E121B] flex items-center gap-2">
          <Mail className="w-4 h-4 text-[#B88A3B]" />
          <span>Email</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-4 text-xs text-[#7A5C38]">
          Needed for order confirmations, shipping notices and password resets. Until it is set up, none of them are sent.
        </p>
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FIELDS.map(({ name, label, type }) => (
              <div key={name}>
                <label htmlFor={`email-${name}`} className="text-xs font-medium text-[#7A5C38] mb-1 block">{label}</label>
                <Input
                  id={`email-${name}`}
                  type={type}
                  autoComplete={type === 'password' ? 'new-password' : 'off'}
                  placeholder={type === 'password' && hasPassword ? 'Saved. Leave empty to keep it' : undefined}
                  disabled={!values}
                  value={values?.[name] ?? ''}
                  onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
                  className="h-9 text-sm border-[#E6DAC4]"
                />
              </div>
            ))}
          </div>
          <p role="status" className={`text-xs ${message?.ok ? 'text-emerald-700' : 'text-red-700'}`}>{message?.text}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={busy || !values} className="text-xs bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] h-9">
              Save email settings
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy || !hasPassword || !values?.ownerEmail}
              onClick={() =>
                void run(async () => {
                  await adminApi('/api/admin/settings/test-email', 'POST', { to: values?.ownerEmail })
                  return `Test email sent to ${values?.ownerEmail}.`
                })
              }
              className="text-xs h-9 border-[#E6DAC4] text-[#5E121B]"
            >
              Send a test email
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

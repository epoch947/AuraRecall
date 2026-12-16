function escapeText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

function stamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
}

/** A daily, floating-time calendar event that works in Apple, Google, and Outlook calendars. */
export function buildReminderIcs({
  time,
  start = new Date(),
  url,
}: {
  time: string
  start?: Date
  url: string
}): string {
  const match = time.match(/^([01]\d|2[0-3]):([0-5]\d)$/)
  if (!match) throw new Error('Reminder time must be HH:MM')
  const date = `${start.getFullYear()}${String(start.getMonth() + 1).padStart(2, '0')}${String(start.getDate()).padStart(2, '0')}`
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AuraRecall//Ritual Reminder//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:aura-ritual-${match[1]}${match[2]}@aurarecall`,
    `DTSTAMP:${stamp(start)}`,
    `DTSTART:${date}T${match[1]}${match[2]}00`,
    'DURATION:PT10M',
    'RRULE:FREQ=DAILY',
    `SUMMARY:${escapeText('AuraRecall · a moment of clarity')}`,
    `DESCRIPTION:${escapeText(`Five quiet minutes with yourself.\n${url}`)}`,
    `URL:${url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:PT0M',
    `DESCRIPTION:${escapeText('Time for your ritual')}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.join('\r\n') + '\r\n'
}

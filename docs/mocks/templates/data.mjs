// Example data only. Addresses use the example domain home.arpa.
export const D = {
  me: { name: 'Quinntyne', address: 'quinntyne@home.arpa', tone: 'orange' },
  people: {
    tutti: { name: 'Tutti', address: 'tutti@home.arpa', tone: 'purple' },
    avery: { name: 'Avery Chen', address: 'avery@home.arpa', tone: 'teal' },
    sam: { name: 'Sam Okafor', address: 'sam@home.arpa', tone: 'blue' },
    priya: { name: 'Priya Raman', address: 'priya@home.arpa', tone: 'pink' },
    morgan: { name: 'Morgan Lee', address: 'morgan@home.arpa', tone: 'green' },
    me: { name: 'Quinntyne', address: 'quinntyne@home.arpa', tone: 'orange' },
  },
  labels: { house: ['House', 'green'], receipts: ['Receipts', 'yellow'], school: ['School', 'blue'], garden: ['Garden', 'teal'], runs: ['Tutti runs', 'purple'], travel: ['Travel', 'pink'] },
  // [id, from, subject, snippet, time, group, {flags}]
  mail: [
    ['m1', 'tutti', 'Nightly backup finished: 3 folders, no errors', 'Photos, documents and the mail store were copied to the basement drive in 6 minutes.', '07:12', 'Today', { unread: 1, app: 'tutti-jobs', labels: ['runs'] }],
    ['m2', 'avery', 'Saturday: who is picking up the soil?', 'The nursery closes at four. I can take the small car if someone else has the trailer.', '06:48', 'Today', { unread: 1, star: 1, labels: ['garden'], count: 4 }],
    ['m3', 'sam', 'Furnace filter and the thermostat schedule', 'I swapped the filter and attached the new schedule. Weekends start an hour later now.', '06:05', 'Today', { unread: 1, clip: 1, labels: ['house'], count: 2 }],
    ['m4', 'priya', 'Parent evening moved to Thursday', 'Same room, 6:30 instead of 7. They asked that we bring the signed form.', 'Yesterday', 'Yesterday', { labels: ['school'] }],
    ['m5', 'tutti', 'Review needed: the recipe site job paused', 'The workflow is waiting for you before it replaces the old pages. Open Tutti to approve.', 'Yesterday', 'Yesterday', { app: 'workflow alerts', labels: ['runs'] }],
    ['m6', 'morgan', 'Re: Lake cabin dates', 'The second week of August works for us. I will hold it until Friday.', 'Yesterday', 'Yesterday', { star: 1, labels: ['travel'], count: 6 }],
    ['m7', 'avery', 'Receipt for the dishwasher repair', 'Keeping this here for the warranty. The part is covered for twelve months.', 'Thu', 'Earlier this week', { clip: 1, labels: ['receipts', 'house'] }],
    ['m8', 'sam', 'Bike tune-up slots', 'I booked two. Yours is the 10:15 one, bring the lock key.', 'Wed', 'Earlier this week', {}],
    ['m9', 'tutti', 'Weekly summary: 14 jobs, 13 succeeded', 'One test job failed on a missing tool and passed on retry. Details inside.', 'Mon', 'Earlier this week', { app: 'tutti-jobs', labels: ['runs'] }],
    ['m10', 'priya', 'Library books due on the 30th', 'Three of them, on the shelf by the door.', 'Dec 18', 'Earlier', { labels: ['school'] }],
    ['m11', 'morgan', 'Photos from the solstice dinner', 'A few of the good ones. The long table one is my favourite.', 'Dec 16', 'Earlier', { clip: 1 }],
    ['m12', 'avery', 'Compost bin instructions', 'Greens and browns, roughly half each. Turn it on Sundays.', 'Dec 12', 'Earlier', { labels: ['garden'] }],
  ],
  files: [['thermostat-weekends.pdf', '214 KB', 'file-text'], ['furnace-filter.jpg', '1.8 MB', 'image'], ['energy-use-2026.csv', '32 KB', 'file-spreadsheet']],
};

import { picksMail, resultsMail, secondedMail, votingMail, type Mail, type MailContext } from './emailTemplates'

/** One of each email with made-up videos: for the admin page and the design review. */
export const SAMPLES = ['seconded', 'voting', 'results', 'picks'] as const
export type Sample = (typeof SAMPLES)[number]

const essay = { videoId: 'sample00001', title: 'The lighthouse that kept moving', channel: 'Long Way Round', category: 'Video essay' }
const live = { videoId: 'sample00002', title: 'One microphone, four voices, no second take', channel: 'Kitchen Sessions', category: 'Live performance' }
const funny = { videoId: 'sample00003', title: 'My dad reviews every chair he has ever owned', channel: 'Tuesday People', category: 'Comedy' }

export function sampleMail(sample: Sample, name: string | null, ctx: MailContext): Mail {
  const poll = { name, slug: '2026', year: 2026 }
  switch (sample) {
    case 'seconded':
      return secondedMail({ ...poll, votingDay: '1 February', videos: [essay] }, ctx)
    case 'voting':
      return votingMail({ ...poll, nominees: 24, lastDay: '28 February', resultsDay: '8 March', made: [essay, funny], nominated: true }, ctx)
    case 'results':
      return resultsMail({ ...poll, winners: [essay, live, funny], yours: [live.videoId] }, ctx)
    case 'picks':
      return picksMail(
        {
          name,
          weekend: '2027-01-08',
          picks: [
            { ...essay, duration: 'PT24M10S', rec: { recommenderCount: 3, because: { kind: 'neighbour', name: 'Sam', similarity: 82, rating: 9 } } },
            { ...live, duration: 'PT11M32S', rec: { recommenderCount: 1, because: { kind: 'category', category: 'Music' } } },
            { ...funny, duration: 'PT8M5S', rec: { recommenderCount: 1, because: { kind: 'house', liked: 'funny' } } },
          ],
        },
        ctx
      )
  }
}

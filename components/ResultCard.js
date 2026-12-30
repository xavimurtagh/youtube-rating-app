import SendCard from './SendCard';
import { drawResult } from './room/postcard';
import { countStep } from '../lib/stepCount';
import { packResult } from '../lib/visit';

/** Sending a taste match back to the person whose room it is, with a picture of it. */
export default function ResultCard({ stage, visit, mine, comparison, title, name, onName, onSend, onClose }) {
  const owner = visit.room.name;
  const { match, same, apart } = comparison;
  return (
    <SendCard
      title={`Send ${owner || 'them'} the result`}
      name={name}
      onName={onName}
      draw={() => drawResult({ stage, visit, comparison, title, guest: name, address: window.location.host })}
      alt={`${owner || 'You'} and ${name || 'me'}: ${match}% taste match${same?.loved ? `. We both loved ${title(same.id)}` : ''}${apart ? `. We don’t talk about ${title(apart.id)}` : ''}`}
      file="our-taste-match.jpg"
      link={`${window.location.origin}/visit#${packResult(visit, mine, name)}`}
      message={{ title: 'Our taste match', text: `${match}% taste match.` }}
      send="Send the result"
      sendCard="Send the picture"
      saveCard="Save the picture"
      close="Back to the room"
      onSend={() => {
        countStep('returned');
        onSend();
      }}
      onClose={onClose}
      small="The link itself holds both sets of scores, and your names. Anyone who has it can see them. We don’t keep a copy."
    >
      They’ll see your match, and what you gave the videos you’ve both rated.
    </SendCard>
  );
}

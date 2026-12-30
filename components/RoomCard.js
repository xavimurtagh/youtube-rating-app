import SendCard from './SendCard';
import { drawPostcard } from './room/postcard';
import { useLibrary } from '../contexts/LibraryContext';
import { roomTitle } from '../lib/room';
import { writeSent } from '../lib/roomKeep';
import { countStep } from '../lib/stepCount';
import { packVisit, visitRatings } from '../lib/visit';
import { spelled } from '../lib/format';

/**
 * Having someone round: a link to the room, where a friend can rate the same
 * videos and see how alike their taste is, and the postcard to go with it. A
 * member with a public profile can be followed from it.
 */
export default function RoomCard({ stage, room, sleeves, rated, onName, onClose }) {
  const { me } = useLibrary();
  const from = me?.publicProfile ? me.id : undefined;
  const ratings = visitRatings(sleeves, rated);
  const packed = packVisit({ room, ratings, from });

  return (
    <SendCard
      title="Have a friend round"
      name={room.name}
      onName={onName}
      draw={() => drawPostcard({ stage, room, sleeves, address: window.location.host })}
      alt={`${roomTitle(room.name)}, with five favourites: ${sleeves.map((s) => `${s.title}, ${s.score}`).join('; ')}`}
      file="my-room.jpg"
      link={`${window.location.origin}/visit#${packed}`}
      message={{ title: roomTitle(room.name), text: 'How similar is our taste?' }}
      send="Send the link"
      sendCard="Send the postcard"
      saveCard="Save the postcard"
      close="Back to the room"
      onSend={() => {
        writeSent(packed);
        countStep('sent');
      }}
      onClose={onClose}
      small={
        <>
          The link itself holds your room{room.name ? ', your name' : ''} and {spelled(ratings.length)} of your ratings
          {from ? ', and lets them follow you' : ''}. Anyone who has it can see them. We don’t keep a copy.
        </>
      }
    >
      They look round your room, rate the same videos, and find out how similar your taste is. No account needed.
    </SendCard>
  );
}

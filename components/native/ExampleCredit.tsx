import room from "../../lib/example-room.json";

export function ExampleCredit({ checklist = false }: { checklist?: boolean }) {
  if (checklist) return <a className="rb-small" href="#rb-example-credit">Sample photo credit</a>;
  return <span className="rb-small" data-shipsite-example-credit id="rb-example-credit">
    Sample photo: “{room.title}” by {room.creator} · <a href={room.licenseUrl}>{room.license}</a> · <a href={room.source}>Wikimedia Commons</a> · <a href={room.original}>Original on Flickr</a>
  </span>;
}

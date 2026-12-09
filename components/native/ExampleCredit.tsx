import room from "../../lib/example-room.json";

export function ExampleCredit({ checklist = false }: { checklist?: boolean }) {
  if (checklist) return <a className="rb-small" href="#rb-example-credit">Sample photo credit</a>;
  return <span className="rb-small" data-shipsite-example-credit id="rb-example-credit">
    Sample photo: {room.title} — an example room photo included with the planner.
  </span>;
}

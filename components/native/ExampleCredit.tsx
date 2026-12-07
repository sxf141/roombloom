import room from "../../lib/example-room.json";

export function ExampleCredit({ checklist = false }: { checklist?: boolean }) {
  if (checklist) return <a className="rb-small" href="#rb-example-credit">清单采用同一张示例照片，见照片署名</a>;
  return <span className="rb-small" data-shipsite-example-credit id="rb-example-credit">
    示例照片：“{room.title}” by {room.creator} · <a href={room.licenseUrl}>{room.license}</a> · <a href={room.source}>照片来源（Wikimedia Commons）</a> · <a href={room.original}>查看原作（Flickr）</a>
  </span>;
}

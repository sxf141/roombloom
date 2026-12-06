import room from "../../lib/example-room.json";

export function ExampleCredit({ checklist = false }: { checklist?: boolean }) {
  return <span className="rb-small" data-shipsite-example-credit>
    {checklist ? "清单依据：" : "示例照片："}“{room.title}” by {room.creator} · {checklist ? (
      <>{room.license} · <a href={room.original}>查看原作（Flickr）</a></>
    ) : (
      <><a href={room.licenseUrl}>{room.license}</a> · <a href={room.source}>照片来源（Wikimedia Commons）</a></>
    )}
  </span>;
}

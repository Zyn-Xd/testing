import { type BagCut, type Item, itemOf, type Slot } from "@/lib/game/clothes";
import { builds, hairColours, type Look, skins } from "@/lib/game/look";
import { type Frame, frameOf, outline, type Pose, standing } from "@/lib/game/shape";
import { type Cloth, Cloths, clothOf } from "./cloth";
import { CoatBack, CoatFront, Shoe, Skirt, Sleeves, TopBody, Trousers } from "./garments";
import { Arms, Extra, Face, HairBack, HairFront, handOf, Hat, Legs, strapAcross, Torso } from "./person";

type Got<S extends Slot> = { item: Extract<Item, { slot: S }>; cloth: Cloth } | null;

/** The model in their clothes, 400 by 900, from the back layer to the front. `prefix` has to be the figure's own on the page. */
export function Figure({ look, pose = standing, prefix }: { look: Look; pose?: Pose; prefix: string }) {
  const { person, wears } = look;
  const frame = frameOf(builds[person.build]);
  const [skin, hair] = [skins[person.skin], hairColours[person.hairColour]];
  const get = <S extends Slot>(slot: S): Got<S> => {
    const worn = wears[slot];
    const item = worn && itemOf(worn.id);
    return worn && item?.slot === slot ? { item: item as Extract<Item, { slot: S }>, cloth: clothOf(prefix, worn) } : null;
  };
  const [dress, top, bottom, coat, shoes, bag, hat, extra] = [get("dress"), get("top"), get("bottom"), get("coat"), get("shoes"), get("bag"), get("hat"), get("extra")];
  const fit = { frame, pose, prefix };
  const upper = `translate(${(pose.shift * 0.55).toFixed(1)} ${pose.bob.toFixed(1)}) rotate(${pose.tilt.toFixed(2)} 200 330)`;
  const head = `rotate(${pose.head.toFixed(2)} 200 150)`;
  const topCut = dress ? dress.item.cut.top : top?.item.cut;
  const topCloth = dress?.cloth ?? top?.cloth;
  const shine = (item?: Item) => item?.tags?.includes("shine") || item?.id === "biker" || item?.id === "raincoat";
  const topPiece = topCut && topCloth && <TopBody {...fit} cut={topCut} cloth={topCloth} shine={shine(dress?.item ?? top?.item)} />;
  const legs = bottom?.item.cut.kind === "legs" ? bottom.item.cut : null;
  const skirt = dress ? dress.item.cut.skirt : bottom?.item.cut.kind === "skirt" ? bottom.item.cut : null;
  const tucked = !dress && top?.item.cut.tuck;
  // Tall boots go over slim trousers and under wide ones.
  const bootsOver = shoes !== null && shoes.item.cut.shaft > 60 && (!legs || legs.end < 26);
  const feet = shoes && ([0, 1] as const).toSorted((a, b) => pose.lift[b] - pose.lift[a]).map((which) => <Shoe key={which} {...fit} cut={shoes.item.cut} cloth={shoes.cloth} which={which} skin={skin} />);
  return (
    <g>
      <Cloths prefix={prefix} wears={Object.values(wears)} />
      <g transform={upper}>
        <g transform={head}><HairBack hair={person.hair} colour={hair} /></g>
        {coat && <CoatBack {...fit} cut={coat.item.cut} cloth={coat.cloth} />}
        {bag?.item.cut === "back" && <path d={outline([[200 - frame.chest - 12, 200], [200 + frame.chest + 12, 200], [200 + frame.chest + 16, 340], [200 - frame.chest - 16, 340]])} fill={bag.cloth.fill} stroke="#000" strokeOpacity=".4" strokeWidth="8" strokeLinejoin="round" />}
      </g>
      <Legs frame={frame} pose={pose} skin={skin} />
      {!shoes && <BareFeet {...fit} skin={skin} />}
      {!bootsOver && feet}
      <g transform={upper}><Torso frame={frame} skin={skin} vest={!topCut} />{tucked && topPiece}</g>
      {legs && bottom && <Trousers {...fit} cut={legs} cloth={bottom.cloth} />}
      {bootsOver && feet}
      <g transform={upper}>
        {skirt && <Skirt {...fit} cut={skirt} cloth={(dress ?? bottom)!.cloth} band={!dress} shine={shine(dress?.item ?? bottom?.item)} />}
        {!tucked && topPiece}
        {extra?.item.cut === "tie" && <Extra kind="tie" cloth={extra.cloth} frame={frame} prefix={prefix} />}
        {extra?.item.cut === "belt" && !coat && <Extra kind="belt" cloth={extra.cloth} frame={frame} prefix={prefix} />}
        {coat && <CoatFront {...fit} cut={coat.item.cut} cloth={coat.cloth} shine={shine(coat.item)} />}
        {extra?.item.cut === "belt" && coat && <Extra kind="belt" cloth={extra.cloth} frame={frame} prefix={prefix} />}
        {bag?.item.cut === "back" && [-1, 1].map((way) => <path key={way} d={`M${200 + way * 34} 184Q${200 + way * 42} 240 ${200 + way * (frame.chest + 2)} 296`} stroke={bag.cloth.hex} strokeWidth="9" fill="none" />)}
        {bag?.item.cut === "cross" && <path d={strapAcross(frame)} stroke={bag.cloth.hex} strokeWidth="5" fill="none" />}
        <Arms frame={frame} pose={pose} skin={skin} gloves={extra?.item.cut === "gloves" ? extra.cloth : undefined} />
        {topCut && topCloth && !coat && <Sleeves {...fit} cut={topCut} cloth={topCloth} off={topCut.neck === "off"} />}
        {coat && <Sleeves {...fit} cut={{ sleeve: coat.item.cut.sleeve, loose: coat.item.cut.loose + 4 }} cloth={coat.cloth} />}
        {bag && bag.item.cut !== "back" && <Bag kind={bag.item.cut} cloth={bag.cloth} frame={frame} pose={pose} prefix={prefix} />}
        {extra?.item.cut === "scarf" && <Extra kind="scarf" cloth={extra.cloth} frame={frame} prefix={prefix} />}
        {extra?.item.cut === "pearls" && <Extra kind="pearls" cloth={extra.cloth} frame={frame} prefix={prefix} />}
        <g transform={head}>
          <Face skin={skin} brow={person.hair === "shaved" ? "#2b1a12" : hair} />
          <HairFront hair={person.hair} colour={hair} />
          {extra && ["sunglasses", "glasses", "hoops"].includes(extra.item.cut) && <Extra kind={extra.item.cut} cloth={extra.cloth} frame={frame} prefix={prefix} />}
          {hat && <Hat kind={hat.item.cut} cloth={hat.cloth} prefix={prefix} />}
        </g>
      </g>
    </g>
  );
}

const barefoot: Extract<Item, { slot: "shoes" }>["cut"] = { shaft: 0, sole: 0, toe: "round", open: true };
const BareFeet = ({ skin, ...fit }: { frame: Frame; pose: Pose; prefix: string; skin: string }) => ([0, 1] as const).map((which) => <Shoe key={which} {...fit} cut={barefoot} cloth={{ fill: skin, hex: "transparent", on: skin }} which={which} skin={skin} />);

function Bag({ kind, cloth, frame, pose, prefix }: { kind: Exclude<BagCut, "back">; cloth: Cloth; frame: Frame; pose: Pose; prefix: string }) {
  const [x, y] = kind === "cross" ? [200 - frame.hip - 12, 384] : handOf(frame, pose);
  const swing = kind === "clutch" ? 0 : pose.swing * -0.5;
  const parts = {
    tote: { handle: "M-16 48Q-14 14 0 14Q14 14 16 48", body: "M-34 48H34L30 132H-30Z", extra: null },
    clutch: { handle: "", body: "M-30 8H30V42H-30Z", extra: <path d="M-30 8L0 28L30 8" fill="none" stroke={cloth.on} strokeOpacity=".6" strokeWidth="2" /> },
    cross: { handle: "", body: "M-24 0H24V38Q24 46 16 46H-16Q-24 46 -24 38Z", extra: <><path d="M-24 0H24V20Q0 32 -24 20Z" fill={cloth.hex} stroke="#000" strokeOpacity=".35" /><circle cy="24" r="4" fill="#d9b45a" /></> },
    bucket: { handle: "M-20 52Q0 -8 20 52", body: "M-25 50H25L21 108Q0 118 -21 108Z", extra: <path d="M-24 60Q0 70 24 60" fill="none" stroke={cloth.on} strokeOpacity=".6" strokeWidth="3" strokeDasharray="4 5" /> },
    case: { handle: "M-14 30V18H14V30", body: "M-44 30H44V96H-44Z", extra: <path d="M-26 30V96M26 30V96" stroke={cloth.on} strokeOpacity=".65" strokeWidth="5" /> },
  }[kind];
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${swing.toFixed(1)})`}>
      {parts.handle && <path d={parts.handle} fill="none" stroke={cloth.hex} strokeWidth="5" />}
      <path d={parts.body} fill={cloth.fill} stroke="#000" strokeOpacity=".38" strokeWidth="1.5" strokeLinejoin="round" /><path d={parts.body} fill={`url(#${prefix}-form)`} />
      {parts.extra}
    </g>
  );
}

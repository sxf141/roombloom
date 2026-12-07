import { toolEnglish } from './tool-english';
// The words the site's own code writes. Page copy lives in content/*.json;
// every other word a visitor reads (tool labels, states, errors, aria-labels,
// the header's and footer's words) comes from here, by key.
// The page (a server component) passes uiStringsFor(language) to its client
// tools as a prop; a client component never imports lib/site-config.

/** Every string the site's code uses, in the primary language. */
const primary = {
  rentalNote: "租房，不打孔：每一条改动都只靠墙放、落地放，墙上的孔一个都不用打。",
  closingBtn: "放入房间照片",
  closingBody: "上传一张房间照片，认出家具，几秒后拿到保留、挪动、先量和零成本四张清单。",
  freshnessLabel: "信息核对日期：",
  closingTitle: "先看看手上的家具能怎么排",
  constraintNote: "租房，不打孔：改动只用靠墙、落地和能拧回来的办法",
  brandHome: "房间布局首页",
  footerNav: "页脚导航",
  mainNav: "主导航",
  navContact: "联系我们",
  contactToolTitle: "先做一份清单，再来问",
  skipToContent: "跳到正文",
  pricingTiersLabel: "套餐",
  billingToggleLabel: "计费周期",
  billingMonthly: "按月",
  billingYearly: "按年",
  perMonth: "/月",
  billedYearly: "按年计费 {y}",
  billedMonthly: "按月计费，可随时取消",
  freeForever: "永久免费，不用登录",
  saveTwoMonths: "省两个月",
  mostPopular: "推荐",
  startFree: "免费开始",
  subscribe: "订阅专业版",
  renewsMonthly: "每月自动续费，可随时取消。",
  pricingCompareTitle: "免费版与专业版对照",
  pricingCompareFeature: "项目",
  menuOpen: "打开菜单",
  menuClose: "关闭菜单",
  signIn: "登录",
  cloudNeedSignIn: "这一步要登录后才能用：登录后专业版替你读这张照片。",
  cloudLimit: "今天的读图次数用完了，明天再来，或者先用上面的四张清单。",
  cloudNotConnected: "读图暂时接不通，先用上面的四张清单。",
  cloudNoAllowance: "本月专业版读图次数已用完，下月自动恢复。",

  home: "房间布局首页",
  pricing: "价格",
  contact: "联系我们",

  uploadChoose: "选择房间照片",
  uploadDrop: "把房间照片拖到这里，或",
  uploadDropBtn: "选择文件",
  exampleLabel: "用示例照片试一次",
  exampleAdviceLabel: "用示例清单试一次",
  uploadHint: "JPG、PNG、WebP。免费识别照片不离开设备；专业版的云端分析把照片发送到本站服务器，用后即删。",
  uploadReplace: "换一张照片",
  modelLoading: "正在加载识别模型（约 10 MB，第一次稍慢）",
  detecting: "正在认家具",
  detectNone: "这张照片里没有认出家具：换一张正对房间的照片，或在下面补上。",
  detectBadType: "只支持 JPG、PNG、WebP 图片，请换一张。",
  photoNotImage: "只支持 JPG、PNG、WebP 图片，换一张照片再试。",
  detectFail: "识别模型没能加载。检查网络后重试，或在下面手动填写家具。",
  detectRetry: "重试识别",
  detectFound: "认出 {n} 件家具。勾掉认错的，漏掉的补上。",
  addItemPlaceholder: "补一件漏掉的，如：落地灯",
  addBtn: "补上这件",
  itemsSummary: "家具清单：{items}（{room}）",
  customSize: "尺寸以你量到的为准",
  generate: "生成建议",
  needPhoto: "先放入房间照片",
  needItems: "先勾选至少一件家具",
  confidence: "把握 {p}%",
  goalLabel: "目标",
  constraintLabel: "约束",
  roomLabel: "房间类型",
  rearrange: "按这个目标重排",
  keepIdleLabel: "保留",
  moveIdleLabel: "挪动",
  listIdleNote: "确认家具清单后，这里给出建议。",
  keepTab: "保留",
  moveTab: "挪动",
  adviceEmpty: "确认家具清单后，这里给出保留与挪动两类建议。",
  keepCount: "保留 {n} 件",
  moveCount: "挪动 {n} 件",
  measureTitle: "先量哪几处（厘米）",
  measureHint: "填入量到的厘米数，下面的建议按真实尺寸重算。",
  measureApply: "填回尺寸，重算建议",
  measureApplied: "已按填回的尺寸重算。",
  measureNone: "这件家具不需要额外量尺。",
  measurePriority: "先量",
  zeroTitle: "零成本先做",
  zeroEmpty: "确认家具清单后，这里给出用现有物品完成的改善。",
  zeroMore: "换三条",
  buyTitle: "要买的话（尺寸是厘米）",
  buyEmpty: "按目标给出品类与尺寸范围；现在没有必须添置的。",
  exportTitle: "带走清单",
  exportEmpty: "还没有清单可带走：先生成建议。",
  copyText: "复制成文字",
  saveImage: "保存为图片",
  copied: "已复制",
  copyFail: "复制失败：请选中文字手动复制。",
  saved: "图片已开始下载。",
  saveFail: "存图失败：请用复制成文字。",
  exportLabel: "清单文字，可编辑",
  cloudPromptLabel: "想让专业版细看哪里？",
  cloudPromptPlaceholder: "例如：窗边这面墙怎么利用",
  cloudBtn: "读这张照片",
  cloudWorking: "正在读图",
  cloudNeed: "先放入房间照片",
  cloudOff: "专业版读图还没接通：先用上面的设备识别，一样免费。",
  cloudErr: "读图失败，这次不扣次数，稍后再试。",
  cloudEmpty: "接口没有返回内容，稍后再试。",
  cloudNote: "专业版读图把照片发到本站服务器，用后即删。",
  clearAll: "清空，重新开始",
  detectTitle: "认家具",
  furnitureLabel: "家具清单（每行一件）",
  furniturePlaceholder: "每行一件，如：三人沙发、茶几、电视柜",
  addedList: "你补上的家具",
  removeAdded: "移除 {n}",
  rearrangeTitle: "保留与挪动",
  keepMoveTitle: "保留与挪动",
  measureInput: "{what}的宽度",
  measurePlaceholder: "厘米",
  cmUnit: "厘米",
  buyNone: "按目标给出品类与尺寸范围；现在没有必须添置的。",
  adviceReady: "家具已确认：{room}的保留与挪动两张清单已按「{goal}」排好。",
  exportPlaceholder: "生成建议后，清单文字出现在这里，可以改。",
  cloudTitle: "专业版读图",

  contactName: "称呼",
  contactEmail: "邮箱",
  contactMessage: "想说的话",
  contactSend: "发送消息",
  contactSending: "发送中",
  contactSent: "已收到你的消息，我们会回复到你的邮箱。",
  contactError: "没发出去，请稍后再试。",
  contactNeed: "请填好邮箱和想说的话。",
  pricingPaused: "暂未开放购买",
  pricingPausedYear: "年付购买开放前，免费版与四张清单都照常可用，不受影响。",
  pricingFree: "免费",
  builtBy: "由 ShipSite 构建",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

const translations: Record<string, Partial<UiStrings>> = { en: toolEnglish };

export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill a template's {name} placeholders. */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));
}

export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "zh-CN", options).format(value);
}

export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "zh-CN", { style: "currency", currency }).format(amount);
}

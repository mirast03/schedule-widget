// The part of the Scriptable API (https://docs.scriptable.app) this script uses.

declare class Color {
  constructor(hex: string, alpha?: number)
}
declare class Font {
  static systemFont(size: number): Font
  static mediumSystemFont(size: number): Font
  static semiboldSystemFont(size: number): Font
  static boldSystemFont(size: number): Font
  static regularMonospacedSystemFont(size: number): Font
  static mediumMonospacedSystemFont(size: number): Font
  static boldMonospacedSystemFont(size: number): Font
}
declare class Size {
  constructor(width: number, height: number)
}
declare class LinearGradient {
  colors: Color[]
  locations: number[]
}
declare class WidgetText {
  font: Font
  textColor: Color
  textOpacity: number
  lineLimit: number
  minimumScaleFactor: number
  leftAlignText(): void
  rightAlignText(): void
}
declare class WidgetDate extends WidgetText {
  applyTimerStyle(): void
  applyTimeStyle(): void
}
declare class WidgetImage {
  imageSize: Size
  tintColor: Color
  imageOpacity: number
}
declare class WidgetSpacer {}
declare class WidgetStack {
  backgroundColor: Color
  cornerRadius: number
  size: Size
  spacing: number
  url: string
  setPadding(top: number, leading: number, bottom: number, trailing: number): void
  layoutHorizontally(): void
  layoutVertically(): void
  topAlignContent(): void
  centerAlignContent(): void
  bottomAlignContent(): void
  addText(text: string): WidgetText
  addDate(date: Date): WidgetDate
  addImage(image: Image): WidgetImage
  addStack(): WidgetStack
  addSpacer(length?: number): WidgetSpacer
}
declare class ListWidget {
  backgroundColor: Color
  backgroundGradient: LinearGradient
  refreshAfterDate: Date
  spacing: number
  url: string
  setPadding(top: number, leading: number, bottom: number, trailing: number): void
  addText(text: string): WidgetText
  addDate(date: Date): WidgetDate
  addImage(image: Image): WidgetImage
  addStack(): WidgetStack
  addSpacer(length?: number): WidgetSpacer
  presentSmall(): Promise<void>
  presentMedium(): Promise<void>
  presentLarge(): Promise<void>
}
declare class Image {}
declare class SFSymbol {
  static named(name: string): SFSymbol
  image: Image
  applyFont(font: Font): void
}
declare class Alert {
  title: string
  message: string
  addAction(title: string): void
  addCancelAction(title: string): void
  presentAlert(): Promise<number>
  presentSheet(): Promise<number>
}
declare class FileManager {
  static local(): FileManager
  documentsDirectory(): string
  joinPath(a: string, b: string): string
  fileExists(path: string): boolean
  readString(path: string): string
  writeString(path: string, text: string): void
}
declare const Pasteboard: { paste(): string | null }
declare const Safari: { open(url: string): void }
declare const Script: { setWidget(widget: ListWidget): void; complete(): void }
declare const config: {
  runsInWidget: boolean
  runsInApp: boolean
  widgetFamily?: 'small' | 'medium' | 'large' | 'extraLarge' | 'accessoryRectangular' | 'accessoryInline' | 'accessoryCircular'
}
declare const args: { queryParameters: Record<string, string>; widgetParameter: string | null }

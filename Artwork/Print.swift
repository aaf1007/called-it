// Offline drawing tools for the game pieces. Build from the project root with
// swiftc -O Artwork/*.swift -o .build/print && .build/print
import AppKit

typealias Paint = UInt32
let ink: Paint = 0x292323
let cream: Paint = 0xFFFCF3
let red: Paint = 0xF95442
let rose: Paint = 0xFF9992
let blue: Paint = 0x4654C7
let sky: Paint = 0x9CD7F9
let navy: Paint = 0x233B86
let lavender: Paint = 0xC8C2FF
let gold: Paint = 0xFFCA39
let honey: Paint = 0xFFAF42
let tangerine: Paint = 0xFFAB52
let stripe: Paint = 0xE8752C
let mint: Paint = 0x79CE9D

private func swatch(_ value: Paint) -> CGColor {
    CGColor(
        red: CGFloat(value >> 16) / 255, green: CGFloat((value >> 8) & 255) / 255,
        blue: CGFloat(value & 255) / 255, alpha: 1)
}

class Print {
    private let context: CGContext
    private let scale: CGFloat
    private let width: Int
    private let height: Int

    init(_ w: Int, _ h: Int, scale: CGFloat) {
        self.scale = scale
        width = Int(CGFloat(w) * scale)
        height = Int(CGFloat(h) * scale)
        context = CGContext(
            data: nil, width: width, height: height, bitsPerComponent: 8,
            bytesPerRow: width * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        context.translateBy(x: 0, y: CGFloat(height))
        context.scaleBy(x: scale, y: -scale)
        context.setLineJoin(.round)
        context.setLineCap(.round)
    }

    func place(
        _ x: CGFloat, _ y: CGFloat, _ size: CGFloat = 1, turn: CGFloat = 0,
        flip: Bool = false, _ draw: () -> Void
    ) {
        context.saveGState()
        context.translateBy(x: x, y: y)
        context.rotate(by: turn * .pi / 180)
        context.scaleBy(x: flip ? -size : size, y: size)
        draw()
        context.restoreGState()
    }

    func clip(_ data: String, _ draw: () -> Void) {
        context.saveGState()
        context.addPath(path(data))
        context.clip()
        draw()
        context.restoreGState()
    }

    // A compact subset of SVG for writing the original ink contours in point coordinates.
    private func path(_ data: String) -> CGPath {
        var tokens = data.split(whereSeparator: \.isWhitespace).makeIterator()
        let p = CGMutablePath()
        func point() -> CGPoint {
            CGPoint(x: Double(tokens.next()!)!, y: Double(tokens.next()!)!)
        }
        while let command = tokens.next() {
            switch command {
            case "M": p.move(to: point())
            case "L": p.addLine(to: point())
            case "Q":
                let c = point()
                p.addQuadCurve(to: point(), control: c)
            case "C":
                let a = point()
                let b = point()
                p.addCurve(to: point(), control1: a, control2: b)
            case "Z": p.closeSubpath()
            default: fatalError("Unknown path command \(command) in \(data)")
            }
        }
        return p
    }

    private func mark(_ contour: CGPath, fill: Paint?, outline: Paint?, weight: CGFloat) {
        if let fill {
            context.addPath(contour)
            context.setFillColor(swatch(fill))
            context.fillPath(using: .evenOdd)
        }
        if let outline {
            context.addPath(contour)
            context.setStrokeColor(swatch(outline))
            context.setLineWidth(weight)
            context.strokePath()
        }
    }
    func line(_ data: String, _ weight: CGFloat = 3, _ color: Paint = ink) {
        mark(path(data), fill: nil, outline: color, weight: weight)
    }
    func fill(_ data: String, _ color: Paint = ink) {
        mark(path(data), fill: color, outline: nil, weight: 0)
    }
    func shape(_ data: String, _ color: Paint, _ weight: CGFloat = 3, _ edge: Paint = ink) {
        mark(path(data), fill: color, outline: edge, weight: weight)
    }
    func oval(
        _ x: CGFloat, _ y: CGFloat, _ r: CGFloat, _ h: CGFloat, _ color: Paint = ink,
        _ weight: CGFloat = 0, _ edge: Paint = ink
    ) {
        let rect = CGRect(x: x - r, y: y - h, width: 2 * r, height: 2 * h)
        mark(
            CGPath(ellipseIn: rect, transform: nil), fill: color,
            outline: weight > 0 ? edge : nil, weight: weight)
    }

    // A little variation in pressure along the edges, and tooth in solid areas.
    // Use page coordinates so overlapping shapes stay registered at every scale.
    private func printTexture(strength: Double) {
        let pixels = context.data!.assumingMemoryBound(to: UInt8.self)
        let source = Array(UnsafeBufferPointer(start: pixels, count: width * height * 4))
        var state: UInt64 = 291402
        func noise() -> Double {
            state = 6_364_136_223_846_793_005 &* state &+ 1_442_695_040_888_963_407
            return Double(state >> 48) / 65535.0 - 0.5
        }
        for y in 0..<height {
            let v = Double(y) / scale
            for x in 0..<width {
                let offset = 4 * (y * width + x)
                let u = Double(x) / scale
                let grain = noise()
                let dx = 0.27 * sin(v * 0.84 + u * 0.18) + 0.13 * cos(2.3 * v - u * 0.38) + 0.39 * noise()
                let dy = 0.29 * cos(u * 0.73 - v * 0.13) + 0.14 * sin(2.7 * u + v * 0.57) + 0.44 * noise()
                let sx = min(max(Double(x) + dx * scale * strength, 0), Double(width - 2))
                let sy = min(max(Double(y) + dy * scale * strength, 0), Double(height - 2))
                let i = 4 * (Int(sy) * width + Int(sx))
                let a = sx - floor(sx)
                let b = sy - floor(sy)
                let tone = (grain * 18 + 5 * noise() + (grain > 0.485 ? 33 : 0)) * min(strength, 1)
                for channel in (0...3).reversed() {
                    let t = i + channel
                    let l = t + 4 * width
                    let top = (1 - a) * Double(source[t]) + a * Double(source[t + 4])
                    let bottom = (1 - a) * Double(source[l]) + a * Double(source[l + 4])
                    let value = (1 - b) * top + b * bottom
                    if channel == 3 {
                        pixels[offset + 3] = UInt8(clamping: Int(value.rounded()))
                    } else {
                        pixels[offset + channel] = min(pixels[offset + 3], UInt8(clamping: Int(value + tone)))
                    }
                }
            }
        }
    }

    func export(_ output: URL, texture: Double = 1, opaque: Bool = false) throws {
        if texture > 0 { printTexture(strength: texture) }
        let cg = context.makeImage()!
        var image = NSBitmapImageRep(cgImage: cg)
        if opaque {
            let rgb = CGContext(
                data: nil, width: width, height: height, bitsPerComponent: 8,
                bytesPerRow: width * 4, space: cg.colorSpace!,
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
            rgb.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
            image = NSBitmapImageRep(cgImage: rgb.makeImage()!)
        }
        try image.representation(using: .png, properties: [:])!.write(to: output)
    }
}

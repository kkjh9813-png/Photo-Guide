import UIKit

/// brain/draw.js가 준 목록대로 구도선, 테두리, 화살표를 그린다
final class GuideView: UIView {
    var shapes: [Brain.Shape] = [] { didSet { setNeedsDisplay() } }

    override init(frame: CGRect) {
        super.init(frame: frame)
        isOpaque = false
        backgroundColor = .clear
        isUserInteractionEnabled = false
        contentMode = .redraw
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    override func draw(_ rect: CGRect) {
        guard let context = UIGraphicsGetCurrentContext() else { return }
        context.setLineCap(.round)
        context.setLineJoin(.round)
        for shape in shapes {
            if let text = shape.t { write(text, shape) } else if let d = shape.d { stroke(d, shape, context) }
        }
    }

    private func stroke(_ d: [Double], _ shape: Brain.Shape, _ context: CGContext) {
        let path = CGMutablePath()
        var i = 0
        while i < d.count {
            if d[i] < 2, i + 2 < d.count {
                let point = CGPoint(x: d[i + 1], y: d[i + 2])
                if d[i] == 0 { path.move(to: point) } else { path.addLine(to: point) }
                i += 3
            } else if d[i] == 2, i + 6 < d.count {
                let center = CGPoint(x: d[i + 1], y: d[i + 2]), radius = CGFloat(d[i + 3])
                let from = CGFloat(d[i + 4]), to = CGFloat(d[i + 5])
                path.move(to: CGPoint(x: center.x + radius * cos(from), y: center.y + radius * sin(from)))
                // 화면은 y가 아래로 커지므로 시계 방향이 반대로 뒤집힌다
                path.addArc(center: center, radius: radius, startAngle: from, endAngle: to, clockwise: d[i + 6] == 0)
                i += 7
            } else {
                break
            }
        }
        if let fill = shape.f {
            context.addPath(path)
            context.setFillColor(UIColor(hex: fill).cgColor)
            context.fillPath()
        }
        context.addPath(path)
        context.setStrokeColor(UIColor(hex: shape.c).withAlphaComponent(CGFloat(shape.a ?? 1)).cgColor)
        context.setLineWidth(CGFloat(shape.w ?? 1))
        context.setLineDash(phase: 0, lengths: (shape.dash ?? []).map { CGFloat($0) })
        context.strokePath()
    }

    private func write(_ text: String, _ shape: Brain.Shape) {
        let font = UIFont.systemFont(ofSize: CGFloat(shape.s ?? 15), weight: .bold)
        let outline: [NSAttributedString.Key: Any] = [.font: font, .strokeColor: UIColor.black.withAlphaComponent(0.7), .strokeWidth: 25]
        let fill: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: UIColor(hex: shape.c)]
        let string = text as NSString
        var point = CGPoint(x: shape.x ?? 0, y: (shape.y ?? 0) - Double(font.ascender))
        if shape.left == nil { point.x -= string.size(withAttributes: fill).width / 2 }
        string.draw(at: point, withAttributes: outline)
        string.draw(at: point, withAttributes: fill)
    }
}

extension UIColor {
    /// "#ffd60a" 같은 색 이름
    convenience init(hex: String) {
        let v = UInt32(hex.dropFirst(), radix: 16) ?? 0xffffff
        self.init(red: CGFloat(v >> 16 & 255) / 255, green: CGFloat(v >> 8 & 255) / 255, blue: CGFloat(v & 255) / 255, alpha: 1)
    }
    static let guideYellow = UIColor(hex: "#ffd60a")
    static let guideGreen = UIColor(hex: "#6df0a8")
}

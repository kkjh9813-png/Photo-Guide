import UIKit

/// 찍은 사진 바둑판. 평소에는 톡 누르면 그 사진이 열린다.
/// 고르는 중(picking)에는 톡 눌러 고르거나, 옆으로 밀기 시작해 지나간 사진을 한꺼번에 고른다. 위아래로 밀면 넘겨 본다
final class PhotoGrid: UIView, UICollectionViewDataSource, UICollectionViewDelegate {
    var onChange: (() -> Void)?
    var onOpen: ((AlbumStore.Shot) -> Void)?
    var picking = false {
        didSet {
            list.isEditing = picking
            list.visibleCells.forEach { ($0 as? PhotoCell)?.picking = picking }
        }
    }
    var load: ((_ shot: AlbumStore.Shot, _ done: @escaping (UIImage?) -> Void) -> Void)?
    private var shots: [AlbumStore.Shot] = []
    private let flow = UICollectionViewFlowLayout()
    private let list: UICollectionView
    private let small = NSCache<NSNumber, UIImage>()

    init() {
        list = UICollectionView(frame: .zero, collectionViewLayout: flow)
        super.init(frame: .zero)
        flow.minimumLineSpacing = 3
        flow.minimumInteritemSpacing = 3
        list.backgroundColor = .black
        list.alwaysBounceVertical = true
        list.register(PhotoCell.self, forCellWithReuseIdentifier: "photo")
        list.dataSource = self
        list.delegate = self
        // 밀어서 고르기는 아이폰이 갖고 있는 기능이다. 고르는 상태(isEditing)에서만 한 손가락으로 된다
        list.allowsMultipleSelection = true
        list.allowsMultipleSelectionDuringEditing = true
        addSubview(list)
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    override func layoutSubviews() {
        super.layoutSubviews()
        guard list.frame != bounds, bounds.width > 0 else { return }
        list.frame = bounds
        let across: CGFloat = bounds.width > 500 ? 6 : 3
        let side = ((bounds.width - 3 * (across - 1)) / across).rounded(.down)
        flow.itemSize = CGSize(width: side, height: side)
    }

    func fill(_ next: [AlbumStore.Shot]) {
        list.indexPathsForSelectedItems?.forEach { list.deselectItem(at: $0, animated: false) }
        shots = next
        list.reloadData()
    }

    /// 고른 사진. 새 사진이 앞
    var picked: [AlbumStore.Shot] { (list.indexPathsForSelectedItems ?? []).map(\.item).sorted().filter(shots.indices.contains).map { shots[$0] } }

    func pickAll(_ on: Bool) {
        for i in shots.indices {
            let place = IndexPath(item: i, section: 0)
            if on { list.selectItem(at: place, animated: false, scrollPosition: []) } else { list.deselectItem(at: place, animated: false) }
        }
        onChange?()
    }

    func collectionView(_ collectionView: UICollectionView, numberOfItemsInSection section: Int) -> Int { shots.count }

    func collectionView(_ collectionView: UICollectionView, cellForItemAt indexPath: IndexPath) -> UICollectionViewCell {
        let cell = collectionView.dequeueReusableCell(withReuseIdentifier: "photo", for: indexPath)
        guard let cell = cell as? PhotoCell else { return cell }
        let shot = shots[indexPath.item], key = NSNumber(value: shot.id)
        cell.accessibilityLabel = "사진 \(indexPath.item + 1)"
        cell.id = shot.id
        cell.picking = picking
        cell.picture.image = small.object(forKey: key)
        if cell.picture.image == nil {
            load?(shot) { [weak self, weak cell] image in
                guard let image else { return }
                self?.small.setObject(image, forKey: key)
                if cell?.id == shot.id { cell?.picture.image = image } // 그사이 다른 사진을 보이게 됐으면 넣지 않는다
            }
        }
        return cell
    }

    func collectionView(_ collectionView: UICollectionView, didSelectItemAt indexPath: IndexPath) {
        guard !picking else {
            onChange?()
            return
        }
        collectionView.deselectItem(at: indexPath, animated: false)
        onOpen?(shots[indexPath.item])
    }
    func collectionView(_ collectionView: UICollectionView, didDeselectItemAt indexPath: IndexPath) { onChange?() }
    func collectionView(_ collectionView: UICollectionView, shouldBeginMultipleSelectionInteractionAt indexPath: IndexPath) -> Bool { picking }
}

final class PhotoCell: UICollectionViewCell {
    let picture = UIImageView()
    var id = 0
    private let mark = UIImageView()

    override init(frame: CGRect) {
        super.init(frame: frame)
        isAccessibilityElement = true
        picture.contentMode = .scaleAspectFill
        picture.clipsToBounds = true
        picture.backgroundColor = UIColor(white: 0.17, alpha: 1)
        picture.layer.borderColor = UIColor.guideYellow.cgColor
        for item in [picture, mark] { contentView.addSubview(item) }
        show()
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    override func layoutSubviews() {
        super.layoutSubviews()
        picture.frame = contentView.bounds
        mark.frame = CGRect(x: bounds.width - 31, y: bounds.height - 31, width: 25, height: 25)
    }

    override var isSelected: Bool { didSet { show() } }
    var picking = false { didSet { show() } } // 고르는 중에만 동그라미와 테두리를 보인다

    private func show() {
        let isSelected = isSelected && picking
        mark.isHidden = !picking
        accessibilityTraits = isSelected ? [.image, .selected] : .image
        picture.layer.borderWidth = isSelected ? 3 : 0
        picture.alpha = isSelected ? 0.75 : 1
        let look = UIImage.SymbolConfiguration(paletteColors: isSelected ? [.black, .guideYellow] : [.white, .black.withAlphaComponent(0.3)])
        mark.image = UIImage(systemName: isSelected ? "checkmark.circle.fill" : "circle", withConfiguration: look)
    }
}

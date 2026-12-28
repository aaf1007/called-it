import Foundation

let catalog = URL(fileURLWithPath: "App/Assets.xcassets")
let study = CommandLine.arguments.contains("--study")
let target = URL(fileURLWithPath: ".build/studies")

func draw(
    _ name: String, _ w: Int, _ h: Int, scale: CGFloat = 3, texture: Double = 1, _ render: (Print) -> Void
) {
    let icon = name == "AppIcon"
    let image = Print(w, h, scale: scale)
    render(image)
    let file = icon ? "icon.png" : "\(name).png"
    let output = study ? target : catalog.appending(path: name + (icon ? ".appiconset" : ".imageset"))
    try! FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
    if !study && !icon {
        let manifest = """
            {
              "images": [{ "filename": "\(file)", "idiom": "universal", "scale": "3x" }],
              "info": {"author": "xcode", "version": 1}
            }
            """
        try! manifest.write(to: output.appending(path: "Contents.json"), atomically: true, encoding: .utf8)
    }
    try! image.export(output.appending(path: file), texture: texture, opaque: icon)
}

draw("OurPlace", 332, 224) { $0.ourPlace() }
draw("Skyward", 320, 224) { $0.skyward() }
draw("Picnic", 320, 224) { $0.picnic() }
draw("Fireflies", 310, 224) { $0.fireflies() }
draw("MovieNight", 310, 224) { $0.movieNight() }
draw("SillyFive", 320, 224) { $0.sillyFive() }

if CommandLine.arguments.contains("--together") { exit(EXIT_SUCCESS) }

draw("Dog", 142, 106, scale: 4) { p in
    p.place(71, 60, turn: -5) { p.face(.dog) }
}
draw("Cat", 130, 106, scale: 4) { p in
    p.place(65, 61, turn: 6) { p.face(.cat) }
}
draw("Television", 280, 224) { $0.television() }
draw("Cart", 286, 224) { $0.shoppingCart() }
draw("Logo", 468, 104, scale: 2, texture: 0.68) { $0.logo() }
draw("ShowType", 244, 152, scale: 2, texture: 0.76) { $0.quickTitle() }
draw("SnackType", 254, 157, scale: 2, texture: 0.76) { $0.snackTitle() }
draw("DogHello", 188, 170) { $0.hello(.dog) }
draw("CatHello", 188, 170) { $0.hello(.cat) }
draw("DogPhone", 254, 240) { $0.privatePick(.dog) }
draw("CatPhone", 254, 240) { $0.privatePick(.cat) }
draw("Letter", 344, 244) { $0.envelope() }
draw("AppIcon", 256, 256, scale: 4, texture: 0.86) { $0.icon() }
draw("HighFive", 336, 184) { $0.highFive() }
draw("Oops", 336, 184) { $0.surprise() }
draw("Trophy", 336, 234) { $0.trophy() }
draw("Groceries", 256, 214) { $0.provisions() }
draw("Medal", 270, 275) { $0.snackMedal() }
draw("Bistro", 300, 224) { $0.bistro() }
draw("FittingRoom", 300, 224) { $0.fittingRoom() }
draw("PhotoStrip", 300, 224) { $0.photoStrip() }
draw("Keepsake", 300, 224) { $0.keepsake() }

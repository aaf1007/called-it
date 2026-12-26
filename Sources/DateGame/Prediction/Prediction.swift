/// One checkable thing to look for on the next date.
/// Raw values are saved on the phone, so keep them stable when the copy changes.
public enum Prediction: String, Codable, CaseIterable, Sendable {
    case fries, popcorn, dessert
    case dog, moon, sign
    case bite, minutes, look

    public enum Topic: CaseIterable, Sendable {
        case snack, stop, phrase

        public var question: String {
            switch self {
            case .snack: "Which snack will we share?"
            case .stop: "What will make us stop and look?"
            case .phrase: "Which line will one of us say?"
            }
        }

        public var predictions: [Prediction] { Prediction.allCases.filter { $0.topic == self } }
    }

    public var topic: Topic {
        switch self {
        case .fries, .popcorn, .dessert: .snack
        case .dog, .moon, .sign: .stop
        case .bite, .minutes, .look: .phrase
        }
    }

    public var title: String {
        switch self {
        case .fries: "Fries, down to the crispy bits"
        case .popcorn: "Popcorn from the same bowl"
        case .dessert: "One dessert, two spoons"
        case .dog: "A very good dog"
        case .moon: "The moon, showing off"
        case .sign: "A sign that makes us laugh"
        case .bite: "“Can I try a bite?”"
        case .minutes: "“Five more minutes”"
        case .look: "“Wait, look at that!”"
        }
    }
}

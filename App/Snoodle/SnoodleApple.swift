import AuthenticationServices

@MainActor
final class SnoodleApple: NSObject, ASAuthorizationControllerDelegate,
    ASAuthorizationControllerPresentationContextProviding
{
    private var anchor: UIWindow?
    private var controller: ASAuthorizationController?
    struct Proof {
        let identity: String
        let authorizationCode: String?
    }
    private var pending: CheckedContinuation<Proof, Error>?

    func proof(challenge: String, window: UIWindow) async throws -> Proof {
        guard pending == nil, SnoodleSite.isToken(challenge) else { throw SnoodleError.invalidRequest }
        let request = ASAuthorizationAppleIDProvider().createRequest()
        request.nonce = challenge
        let controller = ASAuthorizationController(authorizationRequests: [request])
        return try await withCheckedThrowingContinuation { continuation in
            pending = continuation
            anchor = window
            self.controller = controller
            controller.presentationContextProvider = self
            controller.delegate = self
            controller.performRequests()
        }
    }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        anchor ?? ASPresentationAnchor()
    }

    func authorizationController(
        controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization
    ) {
        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
            let data = credential.identityToken, let token = String(data: data, encoding: .utf8)
        else { return cancel() }
        let code = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
        finish(.success(Proof(identity: token, authorizationCode: code)))
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        cancel()
    }

    func cancel() {
        finish(.failure(SnoodleError.cancelled))
    }

    private func finish(_ result: Result<Proof, Error>) {
        let next = pending
        pending = nil
        controller?.delegate = nil
        controller?.presentationContextProvider = nil
        controller = nil
        anchor = nil
        next?.resume(with: result)
    }
}

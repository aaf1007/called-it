import AuthenticationServices

@MainActor
final class SnoodleApple: NSObject, ASAuthorizationControllerDelegate,
    ASAuthorizationControllerPresentationContextProviding
{
    private var anchor: UIWindow?
    private var controller: ASAuthorizationController?
    private var pending: CheckedContinuation<String, Error>?

    func proof(challenge: String, window: UIWindow) async throws -> String {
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
        finish(.success(token))
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        cancel()
    }

    func cancel() {
        finish(.failure(SnoodleError.cancelled))
    }

    private func finish(_ result: Result<String, Error>) {
        let next = pending
        pending = nil
        controller?.delegate = nil
        controller?.presentationContextProvider = nil
        controller = nil
        anchor = nil
        next?.resume(with: result)
    }
}

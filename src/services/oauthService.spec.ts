import { expect } from "chai";
import { AccessToken } from "../authentication";
import { AuthorizationServer } from "../models/authorizationServer";
import { KnownHttpHeaders } from "../models/knownHttpHeaders";
import { OAuthService } from "./oauthService";

describe("OAuthService", () => {
    const backendUrl = "https://contoso.developer.azure-api.net";
    const authorizationServer = <AuthorizationServer>{ name: "auth-server" };

    let sentRequest: any;
    let httpClientMock: any;

    const createService = (accessToken: any): OAuthService => {
        const authenticatorMock: any = {
            getStoredAccessToken: () => accessToken,
            getAccessToken: () => { throw new Error("getAccessToken must not be called."); }
        };
        return new OAuthService(httpClientMock, null, null, null, authenticatorMock);
    };

    const getAuthorizationHeader = () =>
        sentRequest.headers.find(header => header.name === KnownHttpHeaders.Authorization);

    beforeEach(() => {
        sentRequest = null;
        httpClientMock = {
            send: (request: any) => {
                sentRequest = request;
                return Promise.resolve({
                    statusCode: 200,
                    toObject: () => ({ accessTokenType: "bearer", accessToken: "oauth-token" })
                });
            }
        };
    });

    it("Client credentials - sends SAS token of signed-in user.", async () => {
        const sasToken = AccessToken.parse("SharedAccessSignature user1&209901010000&signature");
        const service = createService(sasToken);

        const result = await service.authenticateClientCredentials(backendUrl, authorizationServer, "echo-api");

        expect(result).to.equal("Bearer oauth-token");
        expect(sentRequest.url).to.equal(`${backendUrl}/signin-oauth/credentials/echo-api`);
        expect(getAuthorizationHeader()?.value).to.equal(sasToken.toString());
    });

    it("Client credentials - sends no Authorization header for anonymous user.", async () => {
        const service = createService(null);

        await service.authenticateClientCredentials(backendUrl, authorizationServer, "echo-api");

        expect(getAuthorizationHeader()).to.be.undefined;
    });

    it("Client credentials - does not send non-SAS token.", async () => {
        const armToken = { type: "Bearer", value: "arm-token", isExpired: () => false, toString: () => "Bearer arm-token" };
        const service = createService(armToken);

        await service.authenticateClientCredentials(backendUrl, authorizationServer, "echo-api");

        expect(getAuthorizationHeader()).to.be.undefined;
    });
});

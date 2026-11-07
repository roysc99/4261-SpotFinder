export function createRequireAuth(verifyToken) {
  return async function requireAuth(req, res, next) {
    const match = /^Bearer (\S+)$/i.exec(req.get("authorization") || "");
    if (!match) {
      return res
        .status(401)
        .json({ error: { message: "Please sign in to continue." } });
    }
    try {
      req.user = await verifyToken(match[1]);
    } catch (error) {
      if (
        typeof error.code === "string" &&
        (error.code.startsWith("auth/id-token-") ||
          [
            "auth/argument-error",
            "auth/invalid-id-token",
            "auth/user-disabled",
            "auth/user-not-found",
          ].includes(error.code))
      ) {
        return res
          .status(401)
          .json({
            error: {
              message: "Your session has expired. Please sign in again.",
            },
          });
      }
      return next(error);
    }
    next();
  };
}

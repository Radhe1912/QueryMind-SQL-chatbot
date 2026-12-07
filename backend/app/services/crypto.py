from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException, status
from app.config import SECRET_KEY

_fernet = Fernet(SECRET_KEY.encode() if isinstance(SECRET_KEY, str) else SECRET_KEY)


def encrypt_password(password: str) -> str:
    """Encrypts plaintext password with Fernet symmetric encryption."""
    if not password:
        return ""
    return _fernet.encrypt(password.encode("utf-8")).decode("utf-8")


def decrypt_password(token: str) -> str:
    """Decrypts Fernet encrypted token into plaintext password."""
    if not token:
        return ""
    try:
        return _fernet.decrypt(token.encode("utf-8")).decode("utf-8")
    except (InvalidToken, Exception):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "DECRYPTION_FAILED",
                "message": (
                    "Could not decrypt the saved database password because the encryption key (SECRET_KEY) "
                    "in .env was changed or invalid. Please delete and re-add this connection in the Connections tab."
                )
            }
        )


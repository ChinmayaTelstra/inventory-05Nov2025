import crypto from "crypto";

/**
 * api/shared/utils/cryptoUtils.ts
 * Utility functions for hashing and data versioning
 * MD5 hashing
 * SHA256 hashing
 * Object hashing
 * Testable and reusable
 */

export class CryptoUtils {
  /**
   * Generate MD5 hash from string
   */
  static generateMD5Hash(input: string): string {
    return crypto.createHash("md5").update(input).digest("hex");
  }

  /**
   * Generate SHA256 hash from string
   */
  static generateSHA256Hash(input: string): string {
    return crypto.createHash("sha256").update(input).digest("hex");
  }

  /**
   * Generate hash from object (converts to JSON first)
   */
  static generateObjectHash(obj: any, algorithm: "md5" | "sha256" = "md5"): string {
    const jsonString = JSON.stringify(obj);
    return algorithm === "md5" ? this.generateMD5Hash(jsonString) : this.generateSHA256Hash(jsonString);
  }
}

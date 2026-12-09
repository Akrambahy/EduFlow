// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract CertificateRegistry {
    enum Status {
        None,
        Valid,
        Revoked
    }

    struct Record {
        uint64 issuedAt;
        uint64 revokedAt;
    }

    error NotOwner();
    error ZeroAddress();
    error ZeroCommitment();
    error AlreadyIssued();
    error NotIssued();
    error AlreadyRevoked();

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event Issued(bytes32 indexed commitment, uint64 issuedAt);
    event Revoked(bytes32 indexed commitment, uint64 revokedAt);

    address public owner;
    mapping(bytes32 => Record) private records;

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor() {
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        address previous = owner;
        owner = newOwner;
        emit OwnershipTransferred(previous, newOwner);
    }

    function issue(bytes32 commitment) external onlyOwner {
        if (commitment == bytes32(0)) revert ZeroCommitment();
        Record storage record = records[commitment];
        if (record.issuedAt != 0) revert AlreadyIssued();
        record.issuedAt = uint64(block.timestamp);
        emit Issued(commitment, record.issuedAt);
    }

    function revoke(bytes32 commitment) external onlyOwner {
        Record storage record = records[commitment];
        if (record.issuedAt == 0) revert NotIssued();
        if (record.revokedAt != 0) revert AlreadyRevoked();
        record.revokedAt = uint64(block.timestamp);
        emit Revoked(commitment, record.revokedAt);
    }

    function status(bytes32 commitment)
        external
        view
        returns (Status currentStatus, uint64 issuedAt, uint64 revokedAt)
    {
        Record storage record = records[commitment];
        issuedAt = record.issuedAt;
        revokedAt = record.revokedAt;
        if (issuedAt == 0) {
            return (Status.None, 0, 0);
        }
        if (revokedAt != 0) {
            return (Status.Revoked, issuedAt, revokedAt);
        }
        return (Status.Valid, issuedAt, 0);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import { Test } from "forge-std/Test.sol";
import { CertificateRegistry } from "../src/CertificateRegistry.sol";

contract CertificateRegistryTest is Test {
    CertificateRegistry internal registry;
    address internal owner = address(this);
    address internal other = address(0xBEEF);

    bytes32 internal constant COMMITMENT_A = keccak256("commitment-a");
    bytes32 internal constant COMMITMENT_B = keccak256("commitment-b");

    string internal constant CERT_CODE = "EF-2026-A2B3C4D5";
    string internal constant COURSE_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    string internal constant STUDENT_ID = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
    uint64 internal constant ISSUED_AT_UNIX = 1_765_065_600;
    bytes32 internal constant SALT =
        bytes32(uint256(0x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f20));
    bytes32 internal constant KNOWN_COMMITMENT =
        bytes32(0xe8e89f59a8fb9ce26e169d88b0a6dc9eba441686ff93c7813693eecfa2171524);

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event Issued(bytes32 indexed commitment, uint64 issuedAt);
    event Revoked(bytes32 indexed commitment, uint64 revokedAt);

    function setUp() public {
        registry = new CertificateRegistry();
    }

    function testOwnerIsDeployer() public view {
        assertEq(registry.owner(), owner);
    }

    function testIssueStoresRecordAndStatus() public {
        vm.warp(1_700_000_100);
        registry.issue(COMMITMENT_A);

        (CertificateRegistry.Status s, uint64 issuedAt, uint64 revokedAt) =
            registry.status(COMMITMENT_A);
        assertEq(uint8(s), uint8(CertificateRegistry.Status.Valid));
        assertEq(issuedAt, 1_700_000_100);
        assertEq(revokedAt, 0);
    }

    function testIssueEmitsEvent() public {
        vm.warp(1_700_000_101);
        vm.expectEmit(true, false, false, true);
        emit Issued(COMMITMENT_A, 1_700_000_101);
        registry.issue(COMMITMENT_A);
    }

    function testDuplicateIssueReverts() public {
        registry.issue(COMMITMENT_A);
        vm.expectRevert(CertificateRegistry.AlreadyIssued.selector);
        registry.issue(COMMITMENT_A);
    }

    function testIssueZeroCommitmentReverts() public {
        vm.expectRevert(CertificateRegistry.ZeroCommitment.selector);
        registry.issue(bytes32(0));
    }

    function testOnlyOwnerCanIssue() public {
        vm.prank(other);
        vm.expectRevert(CertificateRegistry.NotOwner.selector);
        registry.issue(COMMITMENT_A);
    }

    function testRevokeFlow() public {
        vm.warp(1_700_000_200);
        registry.issue(COMMITMENT_A);
        vm.warp(1_700_000_300);
        registry.revoke(COMMITMENT_A);

        (CertificateRegistry.Status s, uint64 issuedAt, uint64 revokedAt) =
            registry.status(COMMITMENT_A);
        assertEq(uint8(s), uint8(CertificateRegistry.Status.Revoked));
        assertEq(issuedAt, 1_700_000_200);
        assertEq(revokedAt, 1_700_000_300);
    }

    function testRevokeEmitsEvent() public {
        vm.warp(1_700_000_200);
        registry.issue(COMMITMENT_A);
        vm.warp(1_700_000_300);
        vm.expectEmit(true, false, false, true);
        emit Revoked(COMMITMENT_A, 1_700_000_300);
        registry.revoke(COMMITMENT_A);
    }

    function testRevokeUnknownReverts() public {
        vm.expectRevert(CertificateRegistry.NotIssued.selector);
        registry.revoke(COMMITMENT_A);
    }

    function testDoubleRevokeReverts() public {
        registry.issue(COMMITMENT_A);
        registry.revoke(COMMITMENT_A);
        vm.expectRevert(CertificateRegistry.AlreadyRevoked.selector);
        registry.revoke(COMMITMENT_A);
    }

    function testOnlyOwnerCanRevoke() public {
        registry.issue(COMMITMENT_A);
        vm.prank(other);
        vm.expectRevert(CertificateRegistry.NotOwner.selector);
        registry.revoke(COMMITMENT_A);
    }

    function testTransferOwnership() public {
        vm.expectEmit(true, true, false, false);
        emit OwnershipTransferred(owner, other);
        registry.transferOwnership(other);
        assertEq(registry.owner(), other);

        vm.prank(other);
        registry.issue(COMMITMENT_A);
        (CertificateRegistry.Status s,,) = registry.status(COMMITMENT_A);
        assertEq(uint8(s), uint8(CertificateRegistry.Status.Valid));
    }

    function testOldOwnerCannotIssueAfterTransfer() public {
        registry.transferOwnership(other);
        vm.expectRevert(CertificateRegistry.NotOwner.selector);
        registry.issue(COMMITMENT_A);
    }

    function testTransferOwnershipZeroAddressReverts() public {
        vm.expectRevert(CertificateRegistry.ZeroAddress.selector);
        registry.transferOwnership(address(0));
    }

    function testOnlyOwnerCanTransferOwnership() public {
        vm.prank(other);
        vm.expectRevert(CertificateRegistry.NotOwner.selector);
        registry.transferOwnership(other);
    }

    function testStatusNoneForUnknown() public view {
        (CertificateRegistry.Status s, uint64 issuedAt, uint64 revokedAt) =
            registry.status(COMMITMENT_B);
        assertEq(uint8(s), uint8(CertificateRegistry.Status.None));
        assertEq(issuedAt, 0);
        assertEq(revokedAt, 0);
    }

    function testCommitmentFormulaMatchesKnownVector() public pure {
        bytes32 computed = keccak256(
            abi.encode("EDUFLOW-CERT-V1", CERT_CODE, COURSE_ID, STUDENT_ID, ISSUED_AT_UNIX, SALT)
        );
        assertEq(computed, KNOWN_COMMITMENT);
    }

    function testFuzzIssueAndRevoke(bytes32 commitment, uint64 issueTime, uint64 revokeDelay)
        public
    {
        vm.assume(commitment != bytes32(0));
        issueTime = uint64(bound(issueTime, 1, type(uint64).max - 1));
        revokeDelay = uint64(bound(revokeDelay, 1, type(uint64).max - issueTime));

        vm.warp(issueTime);
        registry.issue(commitment);
        (CertificateRegistry.Status s1, uint64 issuedAt,) = registry.status(commitment);
        assertEq(uint8(s1), uint8(CertificateRegistry.Status.Valid));
        assertEq(issuedAt, issueTime);

        vm.warp(uint64(issueTime) + revokeDelay);
        registry.revoke(commitment);
        (CertificateRegistry.Status s2,, uint64 revokedAt) = registry.status(commitment);
        assertEq(uint8(s2), uint8(CertificateRegistry.Status.Revoked));
        assertEq(revokedAt, uint64(issueTime) + revokeDelay);
    }
}

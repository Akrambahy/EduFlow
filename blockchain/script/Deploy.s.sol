// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import { Script } from "forge-std/Script.sol";
import { CertificateRegistry } from "../src/CertificateRegistry.sol";

contract Deploy is Script {
    function run() external returns (CertificateRegistry registry) {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(deployerKey);
        registry = new CertificateRegistry();
        vm.stopBroadcast();
    }
}

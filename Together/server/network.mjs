import { isIPv4 } from "node:net"

function ipv4Number(address) {
  return address.split(".").reduce((value, byte) => value * 256 + Number(byte), 0)
}

const privateRanges = [
  ["10.0.0.0", "10.255.255.255"],
  ["172.16.0.0", "172.31.255.255"],
  ["192.168.0.0", "192.168.255.255"],
].map(range => range.map(ipv4Number))

export function selectNetwork(interfaces) {
  // Allow only Mac Wi-Fi/Ethernet devices. Sorting puts en0 first, skipping tunnels and bridges.
  for (const name of Object.keys(interfaces).filter(name => /^en\d+$/.test(name)).sort()) {
    for (const { family, internal, address, netmask } of interfaces[name] ?? []) {
      if (internal || family !== "IPv4" || !isIPv4(address) || !isIPv4(netmask)) continue
      // A contiguous mask defines a power-of-two block. Require the whole subnet to be private.
      const size = 2 ** 32 - ipv4Number(netmask)
      if (size < 4 || !Number.isInteger(Math.log2(size))) continue
      const first = Math.floor(ipv4Number(address) / size) * size
      const last = first + size - 1
      if (!privateRanges.some(([low, high]) => first >= low && last <= high)) continue
      function allows(peer) {
        if (!isIPv4(peer)) return false
        const ip = ipv4Number(peer)
        return ip > first && ip < last
      }
      if (allows(address)) return { address, allows }
    }
  }
}

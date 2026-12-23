/*
 * Data Communication Live Code Implementation - updated console version
 *
 * The original 2024 program (kept beside this file) used gets() and
 * fflush(stdin), recursive menus, and a Hamming error check that could
 * never trigger because it checked the codeword it had just encoded.
 * This version keeps the same topics, adds the CRC the old README
 * promised, validates input, and lets you flip a bit to see Hamming
 * correction actually work.
 *
 * The main, interactive version is the web lab in the parent folder.
 *
 * Compile:  gcc Data-Communication-Updated.c -o datacomm -lm
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int read_int(const char *prompt, int min, int max)
{
    int value;
    for (;;) {
        printf("%s", prompt);
        if (scanf("%d", &value) == 1 && value >= min && value <= max)
            return value;
        printf("Please enter a number between %d and %d.\n", min, max);
        int c;
        while ((c = getchar()) != '\n' && c != EOF) { }
    }
}

static void read_bits(const char *prompt, char *out, int max_len)
{
    for (;;) {
        printf("%s", prompt);
        if (scanf("%255s", out) != 1) continue;
        int ok = (int)strlen(out) <= max_len;
        for (int i = 0; out[i]; i++)
            if (out[i] != '0' && out[i] != '1') ok = 0;
        if (ok && out[0]) return;
        printf("Bits only (0 and 1), at most %d of them.\n", max_len);
    }
}

static void bit_stuffing(void)
{
    char data[256];
    read_bits("Enter data bits: ", data, 200);
    printf("Flag 01111110, a 0 is stuffed after five 1s.\nFrame: 01111110");
    int count = 0;
    for (int i = 0; data[i]; i++) {
        putchar(data[i]);
        count = (data[i] == '1') ? count + 1 : 0;
        if (count == 5) {
            putchar('0');
            printf(" <- stuffed");
            count = 0;
        }
    }
    printf("01111110\n");
}

static void char_stuffing(void)
{
    char data[200], start, end;
    printf("Enter data (no spaces): ");
    scanf("%199s", data);
    printf("Start flag character: ");
    scanf(" %c", &start);
    printf("End flag character: ");
    scanf(" %c", &end);
    printf("Frame: %c", start);
    for (int i = 0; data[i]; i++) {
        if (data[i] == start || data[i] == end) putchar(data[i]);
        putchar(data[i]);
    }
    printf("%c\n", end);
}

static void parity(void)
{
    char data[256];
    read_bits("Enter data bits: ", data, 200);
    int ones = 0;
    for (int i = 0; data[i]; i++) ones += data[i] == '1';
    printf("%s has %d ones.\nEven parity codeword: %s%d\nOdd parity codeword:  %s%d\n",
           data, ones, data, ones % 2, data, !(ones % 2));
}

static void crc(void)
{
    char data[256], gen[64], work[320];
    read_bits("Enter data bits: ", data, 200);
    read_bits("Enter generator (e.g. 10011): ", gen, 32);
    int degree = (int)strlen(gen) - 1;
    strcpy(work, data);
    for (int i = 0; i < degree; i++) strcat(work, "0");
    int total = (int)strlen(work);
    for (int i = 0; i + degree < total; i++) {
        if (work[i] == '1')
            for (int j = 0; gen[j]; j++)
                work[i + j] = (work[i + j] == gen[j]) ? '0' : '1';
    }
    printf("Remainder: %s\nCodeword:  %s%s\n", work + total - degree,
           data, work + total - degree);
}

static int is_power_of_two(int n) { return (n & (n - 1)) == 0; }

static void hamming(void)
{
    char data[64];
    read_bits("Enter data bits: ", data, 32);
    int m = (int)strlen(data), r = 0;
    while ((1 << r) < m + r + 1) r++;
    int total = m + r;
    char code[128];
    int next = 0;
    for (int pos = 1; pos <= total; pos++)
        code[pos] = is_power_of_two(pos) ? '0' : data[next++];
    for (int p = 1; p <= total; p <<= 1) {
        int ones = 0;
        for (int q = 1; q <= total; q++)
            if ((q & p) && q != p && code[q] == '1') ones++;
        code[p] = (ones % 2) ? '1' : '0';
    }
    code[total + 1] = '\0';
    printf("Even Hamming codeword: %s (%d parity bits)\n", code + 1, r);

    int flip = read_int("Flip which bit to simulate noise? (0 = none): ", 0, total);
    if (!flip) return;
    code[flip] = (code[flip] == '1') ? '0' : '1';
    printf("Received:              %s\n", code + 1);
    int syndrome = 0;
    for (int p = 1; p <= total; p <<= 1) {
        int ones = 0;
        for (int q = 1; q <= total; q++)
            if ((q & p) && code[q] == '1') ones++;
        if (ones % 2) syndrome += p;
    }
    printf("Syndrome = %d, so bit %d is wrong.\n", syndrome, syndrome);
    code[syndrome] = (code[syndrome] == '1') ? '0' : '1';
    printf("Corrected:             %s\n", code + 1);
}

static void manchester(void)
{
    char data[256];
    read_bits("Enter data bits: ", data, 100);
    printf("Manchester (1 = high-low, 0 = low-high): ");
    for (int i = 0; data[i]; i++)
        printf("%s", data[i] == '1' ? "10" : "01");
    printf("\nNRZ-I (1 flips the level, starts low):  ");
    int level = 0;
    for (int i = 0; data[i]; i++) {
        if (data[i] == '1') level = !level;
        printf("%d", level);
    }
    printf("\n");
}

static void ipv4(void)
{
    int ip[4], prefix;
    char input[64];
    printf("Enter IP with CIDR (e.g. 192.168.10.10/24): ");
    scanf("%63s", input);
    if (sscanf(input, "%d.%d.%d.%d/%d", &ip[0], &ip[1], &ip[2], &ip[3], &prefix) != 5) {
        printf("That does not look like an IPv4/CIDR address.\n");
        return;
    }
    for (int i = 0; i < 4; i++)
        if (ip[i] < 0 || ip[i] > 255 || prefix < 0 || prefix > 32) {
            printf("Octets must be 0-255 and prefix 0-32.\n");
            return;
        }
    unsigned addr = (ip[0] << 24) | (ip[1] << 16) | (ip[2] << 8) | ip[3];
    unsigned mask = prefix ? (0xFFFFFFFFu << (32 - prefix)) : 0;
    unsigned network = addr & mask;
    unsigned broadcast = network | ~mask;
    printf("Subnet mask: %u.%u.%u.%u\n", mask >> 24, (mask >> 16) & 255,
           (mask >> 8) & 255, mask & 255);
    printf("Network:     %u.%u.%u.%u\n", network >> 24, (network >> 16) & 255,
           (network >> 8) & 255, network & 255);
    printf("Broadcast:   %u.%u.%u.%u\n", broadcast >> 24, (broadcast >> 16) & 255,
           (broadcast >> 8) & 255, broadcast & 255);
    unsigned long long hosts = (prefix >= 31) ? (prefix == 31 ? 2 : 1)
        : ((1ULL << (32 - prefix)) - 2);
    printf("Usable hosts: %llu\n", hosts);
}

int main(void)
{
    printf("\n# Data Communication Live Code Implementation (updated) #\n");
    for (;;) {
        printf("\n 1 Bit stuffing\n 2 Character stuffing\n 3 Parity\n"
               " 4 CRC\n 5 Hamming code\n 6 Manchester + NRZ-I\n"
               " 7 IPv4 subnet\n 0 Exit\n");
        int choice = read_int("Enter your choice: ", 0, 7);
        switch (choice) {
        case 0: printf("\nHave a good day!\n"); return 0;
        case 1: bit_stuffing(); break;
        case 2: char_stuffing(); break;
        case 3: parity(); break;
        case 4: crc(); break;
        case 5: hamming(); break;
        case 6: manchester(); break;
        case 7: ipv4(); break;
        }
    }
}

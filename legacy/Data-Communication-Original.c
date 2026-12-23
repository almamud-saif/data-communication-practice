#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdbool.h>

int choice;


void option(); //function for check user input which task want to do.
void Character(); //function for check character stuffing and destuffing.
void CStuffing();  //function for check character stuffing.
void CDeStuffing(); //function for check destuffing.
void Bit();  //function for check Bit stuffing and destuffing.
void BStuffing();  //function for check Bit stuffing.
void BDeStuffing(); //function for check character destuffing.
void Parity(); //function for check even and odd parity checker.
void Hamming(); //function for check even and odd Hamming code.
void EvenHamming(); //function for check even Hamming code.
void getIndex(int start, int ans[], int *size, int N); //function for get index value even and odd Hamming.
int detectError(int ModStr[], int N); //function for check error in EVEN Hamming code
void calculateParityBits(int ModStr[], int N);  //function for calculate number of parity bits in EVEN Hamming code
void OddHamming(); //function for check odd Hamming code.
int detectError1(int ModStr[], int N); //function for detect error in Odd hamming code value
void calculateParityBits1(int ModStr[], int N); //function for calculate parity bit in Odd Hamming code value
void NRZ(); //function for check NRZ-I encoding.
void IPCheck(); //function for IP check.
void decimalToBinary(int n, char *binary); //function for convert decimal to binary for IP value.
char getClass(int firstOctet); //function for check the class name in IP value.
void calSubMask(int preLen, int *subMask); //function for check subnet mask in IP value.
void calNetAdd(int *ip, int *subMask, int *netAdd); // function for check network address in IP value.
void calBroadAdd(int *netAdd, int *subMask, int *broadcastAddress); //function for check Broadcast address in IP value.
int calNumOfHosts(int preLen); //function for calculate number of host id in IP value.
void Manchester(); //function for check Manchester encoding and decoding.
void HamEncodindg(); // function for manchester encoding.
void HamDecoding(); //function for manchester decoding.
//void decoding(int n); // function for calculate manchester decoding.
void Exit(); //function for Exit the project.


int main()
{
    printf("\t#Welcome to Data Communication Live Code Implementation!!#\n");
    printf("--------------------------------------------------------------\n");
    printf("--------------------------------------------------------------\n\n\n");

    option();
}




//function for check user input which task want to do.
void option()
{
    printf("\nPress 1 for Character Stuffing & De-Stuffing.\n");
    printf("Press 2 for Bit Stuffing & De-Stuffing.\n");
    printf("Press 3 for Even & Odd Parity checker.\n");
    printf("Press 4 for Even & Odd Hamming Code.\n");
    printf("Press 5 for Encoding and Decoding Scheme Using NRZ-I.\n");
    printf("Press 6 for IPv4 implementation of Decimal to Binary.\n");
    printf("Press 7 for Encoding and Decoding Scheme Using Manchester.\n");
    printf("Press 8 for Exit.\n\n");
    printf("Enter your choice: ");
    scanf("%d",&choice);

    switch(choice)
    {
    case 1:
        Character();
        break;
    case 2:
        Bit();
        break;
    case 3:
        Parity();
        break;
    case 4:
        Hamming();
        break;
    case 5:
        NRZ();
        break;
    case 6:
        IPCheck();
        break;
    case 7:
        Manchester();
        break;
    case 8:
    {
        printf("\nExit\n\n");
        Exit();
        break;
    }
    default:
    {
        printf("\nYou enter a wrong number.\n"
               "Please enter a valid option\n\n");
        option();
        break;
    }
    }
}






//function for check character stuffing and destuffing.
void Character()
{
    printf("\nWhich task want to be do now."
           "\nPress 1 for Character Stuffing: "
           "\nPress 2 for Character De-Stuffing"
           "\nEnter your choice: ");
    scanf("%d",&choice);

    if(choice==1)
        CStuffing();
    else if(choice==2)
        CDeStuffing();
    else
    {
        printf("\nYou enter a wrong number.");
        printf("\nAre you want to continue or not y/n:"
               "\n1 for yes"
               "\nAny number for main menu.");
        scanf("%d",&choice);

        if(choice == 1)
            Character();
        else
            option();
    }
}




//function for check character stuffing.
void CStuffing()
{
    char A[100],fs[50]=" ",t[3],SD,ED,x[3],s[3],d[3],y[3];
    int i,j,p=0,q=0;

    printf("\nEnter characters to be Stuffing: ");
    fflush(stdin);
    gets(A);
    printf("\nEnter a character that represent the starting stuffing:");
    scanf("%c",&SD);
    fflush(stdin);
    printf("\nEnter a character that represent the ending stuffing:");
    scanf("%c",&ED);
    x[0] = s[0] = s[1] = SD;
    x[1] = s[2] = '\0';
    y[0] = d[0] = d[1] = ED;
    d[2] = y[1] = '\0';
    strcat(fs, x);
    for(i = 0; i < strlen(A); i++)
    {
        t[0] = A[i];
        t[1] = '\0';
        if(t[0] == SD)
            strcat(fs, s);
        else if(t[0] == ED)
            strcat(fs, d);
        else
            strcat(fs, t);
    }
    strcat(fs, y);
    printf("\nAfter stuffing:%s", fs);

    printf("\n\nAre you want to repeat?"
           "\n1 for repeat."
           "\n2 for character De-Stuffing."
           "\nAny number for main menu.\n");
    scanf("%d",&choice);

    if(choice==1)
        CStuffing();
    else if(choice==2)
        CDeStuffing();
    else
        option();
}






//function for check destuffing.
void CDeStuffing()
{
    char stuffed[150], destuffed[100], SD, ED;
    int i, j = 0;

    printf("\nEnter the stuffed characters: ");
    fflush(stdin);
    gets(stuffed);
    printf("\nEnter the character that represents the starting stuffing: ");
    scanf("%c", &SD);
    fflush(stdin);
    printf("\nEnter the character that represents the ending stuffing: ");
    scanf("%c", &ED);

    // Remove the start stuffing indicator
    if (stuffed[0] == SD)
    {
        i = 1;
    }
    else
    {
        i = 0;
    }

    // Process the stuffed characters to remove stuffing
    while (i < strlen(stuffed))
    {
        if (stuffed[i] == SD)
        {
            if (stuffed[i + 1] == SD)
            {
                destuffed[j++] = SD;
                i += 2;
            }
            else
            {
                i++;
            }
        }
        else if (stuffed[i] == ED)
        {
            if (stuffed[i + 1] == ED)
            {
                destuffed[j++] = ED;
                i += 2;
            }
            else
            {
                break; // End of stuffed string
            }
        }
        else
        {
            destuffed[j++] = stuffed[i++];
        }
    }

    destuffed[j] = '\0'; // Null-terminate the destuffed string

    printf("\nAfter destuffing: %s\n", destuffed);

    printf("\n\nAre you want to repeat?"
           "\n1 for repeat."
           "\n2 for character Stuffing."
           "\nAny number for main menu.\n");
    scanf("%d",&choice);

    if(choice==1)
        CDeStuffing();
    else if(choice==2)
        CStuffing();
    else
        option();
}




//function for check Bit stuffing and destuffing.
void  Bit()
{
    printf("\nWhich task want to be do now."
           "\nPress 1 for Bit Stuffing: "
           "\nPress 2 for Bit De-Stuffing"
           "\nEnter your choice: ");
    scanf("%d",&choice);

    if(choice==1)
        BStuffing();
    else if(choice==2)
        BDeStuffing();
    else
    {
        printf("\nYou enter a wrong number.");
        printf("\nAre you want to continue or not y/n:"
               "\n1 for yes"
               "\nAny number for main menu.");
        scanf("%d",&choice);

        if(choice == 1)
            Bit();
        else
            option();
    }
}





//function for check Bit stuffing.
void BStuffing()
{
    char Data[100],flag[10];

    printf("\nEnter Data to be stuffing(formate: 1011): ");
    fflush(stdin);
    gets(Data);  //input from user
    fflush(stdin);
    printf("\nEnter your flag value(formate: 1011):");
    gets(flag);//input from user

    int index=0;
    char result[100];

    for(int i=0; i<strlen(flag); i++)
        result[index++]=flag[i];  //putting flag value in the 1st of result array

    int count=0;
    for(int i=0; i<strlen(Data); i++)
    {
        if(Data[i]=='0')
        {
            result[index++]='0';
            count=0;
        }
        else
        {
            count++;
            result[index++]='1';
            if(count==strlen(flag)-1) //compare data value with flag value
            {
                result[index++]='0';
                count=0;
            }
        }
    }

    for(int i=0; i<strlen(flag); i++)
        result[index++]=flag[i]; //putting flag value in last position of result array
    result[index]='\0';

    printf("\nAfter Stuffing: %s", result);

    printf("\n\nAre you want to repeat?"
           "\n1 for repeat."
           "\n2 for Bit De-Stuffing."
           "\nAny number for main menu.\n");
    scanf("%d",&choice);

    if(choice==1)
        BStuffing();
    else if(choice==2)
        BDeStuffing();
    else
        option();
}






//function for check character destuffing.
void BDeStuffing()
{
    char Data[100],flag[10],result[100];
    printf("\nEnter Stuffed data: ");
    fflush(stdin);
    gets(Data); //input from user
    fflush(stdin);
    printf("\nEnter your flag value:");
    gets(flag);//input from user

    int count=0,index=0;

    for(int i=strlen(flag); i<strlen(Data)-strlen(flag); i++)
    {
        if(Data[i]=='1')
        {
            result[index++]='1';
            count++;
            if(count==strlen(flag)-1)
            {
                i++;
                count=0;
            }
        }
        else
        {
            result[index++]='0';
            count=0;
        }
    }
    result[index]='\0';
    printf("After de-stuffing: %s",result);

    printf("\n\nAre you want to repeat?"
           "\n1 for repeat."
           "\n2 for Bit Stuffing."
           "\nAny number for main menu.\n");
    scanf("%d",&choice);

    if(choice==1)
        BDeStuffing();
    else if(choice==2)
        BStuffing();
    else
        option();
}




//function for check even and odd parity checker.
void Parity()
{
    int number, temp[1000];

    printf("Enter an integer number: ");
    scanf("%d", &number);

    // Convert decimal to binary
    printf("\nBinary representation of number: ");
    int j = 0;
    if (number == 0)
    {
        temp[j++] = 0;
    }
    else
    {
        while (number > 0)
        {
            temp[j++] = number % 2;
            number /= 2;
        }
    }

    int k = 0, result[1000], cnt = 0;
    for (int i = j - 1; i >= 0; i--)
    {
        result[k++] = temp[i];
        printf("%d", result[k - 1]);
        if (result[k - 1] == 1)
            cnt++;
    }

    printf("\nEven Parity: ");
    if (cnt % 2 == 0)
        result[k] = 0;
    else
        result[k] = 1;

    for (int i = 0; i <= k; i++)
        printf("%d", result[i]);

    printf("\nOdd Parity: ");
    if (cnt % 2 == 0)
        result[k] = 1;
    else
        result[k] = 0;

    for (int i = 0; i <= k; i++)
        printf("%d", result[i]);

    printf("\n");

    printf("\n\nAre you want to repeat?"
           "\n1 for repeat."
           "\nAny number for main menu.\n");
    scanf("%d",&choice);

    if(choice==1)
        Parity();
    else
        option();
}






//function for check even and odd Hamming code.
void Hamming()
{
    printf("\nWhich task want to be do now."
           "\nPress 1 for Even Hamming."
           "\nPress 2 for Odd Hamming."
           "\nEnter your choice: ");
    scanf("%d",&choice);

    if(choice==1)
        EvenHamming();
    else if(choice==2)
        OddHamming();
    else
    {
        printf("\nYou enter a wrong number.");
        printf("\nAre you want to continue or not y/n:"
               "\n1 for yes"
               "\nAny number for main menu.");
        scanf("%d",&choice);

        if(choice == 1)
            Hamming();
        else
            option();
    }
}





//function for check even Hamming code.
void EvenHamming()
{
    int input[100], i, j, k = 2, n, ModStr[100];
    printf("\nEnter number of input bits: ");
    scanf("%d", &n);
    printf("\nEnter your input bits (format: 0 1 1): ");
    for (i = 1; i <= n; i++)
        scanf("%d", &input[i]);

    ModStr[1] = 2;
    ModStr[2] = 2;
    j = 3;
    for (i = 1; i <= n; i++)
    {
        if (j == pow(2, k))
        {
            k++;
            ModStr[j++] = 2;
            ModStr[j++] = input[i];
        }
        else
        {
            ModStr[j++] = input[i];
        }
    }
    ModStr[j] = '\0';

    int cnt1 = 0;
    for (i = 1; i < j; i++)
    {
        if (ModStr[i] == 2)
            cnt1++;
    }

    printf("\nNumber of parity bits: %d", cnt1);
    printf("\n");

    int N = j;

    // Calculate parity bits
    calculateParityBits(ModStr, N);


    printf("\nHamming encoding value = ");
    for (i = 1; i < j; i++)
        // print the value of hamming encoding
        printf("%d ", ModStr[i]);
    printf("\n\n");



    // Detect and correct errors
    int errorPosition = detectError(ModStr, N);

    if (errorPosition == 0)
    {
        printf("No error in the received Hamming code.\n");
    }
    else
    {
        printf("Error detected at position: %d\n", errorPosition);
        ModStr[errorPosition] = !ModStr[errorPosition]; // Correct the error
        printf("Corrected Hamming code: ");
        for (i = 1; i < j; i++)
            printf("%d ", ModStr[i]);
        printf("\n");
    }




    printf("\n\nAre you want to repeat?"
           "\n1 for repeat."
           "\n2 for Odd Hamming."
           "\nAny number for main menu.\n");
    scanf("%d",&choice);

    if(choice==1)
        EvenHamming();
    else if(choice==2)
        OddHamming();
    else
        option();
}




//function for get index value even and odd Hamming.
void getIndex(int start, int ans[], int *size, int N)
{
    int i = start;
    bool cankeep = true;
    *size = 0;

    // Loop to generate the sequence of indices
    while (i < N)
    {
        // Toggle cankeep if i is a multiple of start (except the first instance)
        if (i % start == 0 && i != start)
        {
            cankeep = !cankeep;
        }
        // Add index to ans array if cankeep is true
        if (cankeep)
        {
            ans[*size] = i;
            (*size)++;
        }
        i++;
    }
}


//function for calculate number of parity bits in Hamming code
void calculateParityBits(int ModStr[], int N)
{
    int arr[100], size, p = 0, cnt;

    // Loop through powers of 2 less than N/2
    while ((1 << p) < N)
    {
        int start = 1 << p; // Calculate 2^p
        getIndex(start, arr, &size, N); // Generate indices for the current start value

        cnt = 0;
        for (int i = 0; i < size; i++)
        {
            if (ModStr[arr[i]] == 1)
                cnt++;
        }

        if (cnt % 2 == 0)
            ModStr[start] = 0;
        else
            ModStr[start] = 1;

        p++; // Increment p to check the next power of 2
    }
}



//function for check error in Hamming code
int detectError(int ModStr[], int N)
{
    int arr[100], size, p = 0, cnt, errorPosition = 0;

    // Loop through powers of 2 less than N/2
    while ((1 << p) < N)
    {
        int start = 1 << p; // Calculate 2^p
        getIndex(start, arr, &size, N); // Generate indices for the current start value

        cnt = 0;
        for (int i = 0; i < size; i++)
        {
            if (ModStr[arr[i]] == 1)
                cnt++;
        }

        if (cnt % 2 != ModStr[start])
        {
            errorPosition += start; // Accumulate the positions of errors
        }

        p++; // Increment p to check the next power of 2
    }

    return errorPosition;
}





//function for check odd Hamming code.
void OddHamming()
{
     int input[100], i, j, k = 2, n, ModStr[100];
    printf("Enter number of input bits: ");
    scanf("%d", &n);
    printf("\nEnter your input bits (format: 0 1 1): ");
    for (i = 1; i <= n; i++)
        scanf("%d", &input[i]);

    ModStr[1] = 2;
    ModStr[2] = 2;
    j = 3;
    for (i = 1; i <= n; i++)
    {
        if (j == pow(2, k))
        {
            k++;
            ModStr[j++] = 2;
            ModStr[j++] = input[i];
        }
        else
        {
            ModStr[j++] = input[i];
        }
    }
    ModStr[j] = '\0';

    int cnt1 = 0;
    for (i = 1; i < j; i++)
    {
        if (ModStr[i] == 2)
            cnt1++;
    }

    printf("\nNumber of parity bits: %d", cnt1);
    printf("\n");

    int N = j;

    // Calculate parity bits
    calculateParityBits1(ModStr, N);


    printf("\nOdd Hamming encoding value = ");
    for (i = 1; i < j; i++)
        // print the value of hamming encoding
        printf("%d ", ModStr[i]);
    printf("\n\n");



    // Detect and correct errors
    int errorPosition = detectError1(ModStr, N);

    if (errorPosition == 0)
    {
        printf("No error in the received Hamming code.\n");
    }
    else
    {
        printf("Error detected at position: %d\n", errorPosition);
        ModStr[errorPosition] = !ModStr[errorPosition]; // Correct the error
        printf("Corrected Hamming code: ");
        for (i = 1; i < j; i++)
            printf("%d ", ModStr[i]);
        printf("\n");
    }
    printf("\n");



    printf("\n\nAre you want to repeat?"
           "\n1 for repeat."
           "\n2 for Even Hamming."
           "\nAny number for main menu.\n");
    scanf("%d",&choice);

    if(choice==1)
        OddHamming();
    else if(choice==2)
        EvenHamming();
    else
        option();
}






//function for calculate parity bit in Odd Hamming code value
void calculateParityBits1(int ModStr[], int N)
{
    int arr[100], size, p = 0, cnt;

    // Loop through powers of 2 less than N/2
    while ((1 << p) < N)
    {
        int start = 1 << p; // Calculate 2^p
        getIndex(start, arr, &size, N); // Generate indices for the current start value

        cnt = 0;
        for (int i = 0; i < size; i++)
        {
            if (ModStr[arr[i]] == 1)
                cnt++;
        }

        if (cnt % 2 == 0)
            ModStr[start] = 1;
        else
            ModStr[start] = 0;

        p++; // Increment p to check the next power of 2
    }
}




//function for detect error in Odd hamming code value
int detectError1(int ModStr[], int N)
{
    int arr[100], size, p = 0, cnt, errorPosition = 0;

    // Loop through powers of 2 less than N/2
    while ((1 << p) < N)
    {
        int start = 1 << p; // Calculate 2^p
        getIndex(start, arr, &size, N); // Generate indices for the current start value

        cnt = 0;
        for (int i = 0; i < size; i++)
        {
            if (ModStr[arr[i]] == 1)
                cnt++;
        }

        if (cnt % 2 == ModStr[start])
        {
            errorPosition += start; // Accumulate the positions of errors
        }

        p++; // Increment p to check the next power of 2
    }

    return errorPosition;
}








//function for check NRZ-I encoding.
void NRZ()
{
    int n,bits[100],i,j=0;
    printf("Enter number of bits: ");
    scanf("%d",&n);

    char result[100];

    printf("\nEnter your bits(Formate: 1 0 1 1): ");
    for(i=0; i<n; i++)
        scanf("%d",&bits[i]);

    result[j++]='N';
    for(i=0; i<n; i++)
    {
        if(bits[i]==1 && result[j-1]=='N')
            result[j++]='L';
        else if(bits[i]==1 && result[j-1]=='H')
            result[j++]='L';
        else if(bits[i]==1 && result[j-1]=='L')
            result[j++]='H';
        else if(bits[i]==0 && result[j-1]=='N')
            result[j++]='H';
        else if(bits[i]==0 && result[j-1]=='L')
            result[j++]='L';
        else if(bits[i]==0 && result[j-1]=='H')
            result[j++]='H';

    }

    result[j++]='N';

    printf("\nResult = ");
    for(i=0; i<n+2; i++)
        printf("%c",result[i]);


    printf("\n\nAre you want to repeat?"
           "\n1 for repeat."
           "\nAny number for main menu.\n");
    scanf("%d",&choice);

    if(choice==1)
        NRZ();
    else
        option();

}





//function for IP check.
void IPCheck()
{
    char input[20];
    int ip[4], preLen,netAdd[4], brodAdd[4],subMask[4] = {0, 0, 0, 0};

    // Prompt the user for the IP address with CIDR notation
    printf("Enter the IP address with CIDR notation (e.g., 192.168.10.10/24): ");
    scanf("%s", input);

    // Parse the input
    sscanf(input, "%d.%d.%d.%d/%d", &ip[0], &ip[1], &ip[2], &ip[3], &preLen);

    // Calculate the subnet mask, network address, and broadcast address
    calSubMask(preLen, subMask);
    calNetAdd(ip, subMask, netAdd);
    calBroadAdd(netAdd, subMask, brodAdd);

    // Convert the IP address, subnet mask, network address, and broadcast address to binary
    char binaryIP[4][9], binarySM[4][9], binaryNA[4][9], binaryBA[4][9];
    for (int i = 0; i < 4; ++i)
    {
        decimalToBinary(ip[i], binaryIP[i]);
        decimalToBinary(subMask[i], binarySM[i]);
        decimalToBinary(netAdd[i], binaryNA[i]);
        decimalToBinary(brodAdd[i], binaryBA[i]);
    }

    // Get the class of the IP address
    char ipClass = getClass(ip[0]);

    // Calculate the number of hosts
    int numOfHosts = calNumOfHosts(preLen);

    // Print the results
    printf("\nIPv4         : %s.%s.%s.%s\n", binaryIP[0], binaryIP[1], binaryIP[2], binaryIP[3]);
    printf("SubMask      : %s.%s.%s.%s\n", binarySM[0], binarySM[1], binarySM[2], binarySM[3]);
    printf("NetAdd       : %s.%s.%s.%s\n", binaryNA[0], binaryNA[1], binaryNA[2], binaryNA[3]);
    printf("BroadAdd     : %s.%s.%s.%s\n", binaryBA[0], binaryBA[1], binaryBA[2], binaryBA[3]);
    printf("Class        : %c\n", ipClass);
    printf("Num of hosts : %d\n", numOfHosts);


    printf("\n\nAre you want to repeat?"
           "\n1 for repeat."
           "\nAny number for main menu.\n");
    scanf("%d",&choice);

    if(choice==1)
        IPCheck();
    else
        option();
}





//function for convert decimal to binary for IP value.
void decimalToBinary(int n, char *binary)
{
    for (int i = 7; i >= 0; --i)
    {
        binary[7 - i] = (n & (1 << i)) ? '1' : '0';
    }
    binary[8] = '\0';
}





// Function to get the class of the IP address based on the first octet
char getClass(int firstOctet)
{
    if (firstOctet >= 0 && firstOctet <= 127)
        return 'A';
    else if (firstOctet >= 128 && firstOctet <= 191)
        return 'B';
    else if (firstOctet >= 192 && firstOctet <= 223)
        return 'C';
    else if (firstOctet >= 224 && firstOctet <= 239)
        return 'D';
    else
        return 'E';
}






// Function to calculate the subnet mask from the prefix length
void calSubMask(int preLen, int *subMask)
{
    for (int i = 0; i < 4; i++)
    {
        if (preLen >= 8)
        {
            subMask[i] = 255;
            preLen -= 8;
        }
        else
        {
            subMask[i] = 256 - (1 << (8 - preLen));
            preLen = 0;
        }
    }
}





// Function to calculate the network address
void calNetAdd(int *ip, int *subMask, int *netAdd)
{
    for (int i = 0; i < 4; i++)
    {
        netAdd[i] = ip[i] & subMask[i];
    }
}




// Function to calculate the broadcast address
void calBroadAdd(int *netAdd, int *subMask, int *broadcastAddress)
{
    for (int i = 0; i < 4; i++)
    {
        broadcastAddress[i] = netAdd[i] | (~subMask[i] & 255);
    }
}



// Function to calculate the number of hosts
int calNumOfHosts(int preLen)
{
    return (1 << (32 - preLen)) - 2;
}




//function for Manchester encoding and decoding.
void Manchester()
{
    printf("\nWhich task want to be do now."
           "\nPress 1 for Manchester Encoding."
           "\nPress 2 for Manchester Decoding."
           "\nEnter your choice: ");
    scanf("%d",&choice);

    if(choice==1)
        HamEncodindg();
    else if(choice==2)
        HamDecoding();
    else
    {
        printf("\nYou enter a wrong number.");
        printf("\nAre you want to continue or not y/n:"
               "\n1 for yes"
               "\nAny number for main menu.");
        scanf("%d",&choice);

        if(choice == 1)
            Manchester();
        else
            option();
    }

}





// function for manchester encoding.
void HamEncodindg()
{
    int n,bits[100],i,j=0;
    printf("Enter number of bits: ");
    scanf("%d",&n);

    int result[100];

    printf("\nEnter your bits(format:1 0 0): ");
    for(i=0; i<n; i++)
        scanf("%d",&bits[i]);


    for(i=0; i<n; i++)
    {
        // Encoded 10, corresponds to bit 1 or for 1 encode value is HIGH to LOW
        if(bits[i]==1)
        {
            result[j++]=1;
            result[j++]=0;
        }

        // Encoded 01, corresponds to bit 0 or for 0 encode value is LOW to HIGH
        if(bits[i]==0)
        {
            result[j++]=0;
            result[j++]=1;
        }
    }


    printf("\nResult = ");
    for(i=0; i<j; i++)
        printf("%d",result[i]);

    printf("\n");


    printf("\n\nAre you want to repeat?"
           "\n1 for repeat."
           "\n2 for Manchester Decoding."
           "\nAny number for main menu.\n");
    scanf("%d",&choice);

    if(choice==1)
        HamEncodindg();
    else if(choice==2)
        HamDecoding();
    else
        option();

}




//function for manchester decoding.
void HamDecoding()
{
    int n;
    printf("Enter even Manchester encoding bits number: ");
    scanf("%d",&n);

    int bits[100],j=0,result[100];


    if(n%2==0)
    {
        printf("\nEnter your Manchester bits:(format:1 0 1 1): ");
        for(int i=0; i<n; i++)
            scanf("%d",&bits[i]);
        for(int i=0; i<n; i++)
        {
            // Encoded 1, corresponds to bit 10
            if(bits[i]==1 && bits[++i]==0)
                result[j++]=1;
            // Encoded 0, corresponds to bit 01
            else if(bits[i]==0 && bits[++i]==1)
                result[j++]=0;
            else
            {
                printf("\nYou enter wrong Manchester encoding bits");

            }
        }
    }
    else
    {
        printf("\nYou enter wrong Manchester encoding bits.\n");
        printf("Are you want to continue or not.\n"
               "1. for continue.\n"
               "Any number for main menu.\n");
        scanf("%d",&choice);

        if(choice==1)
            HamDecoding();
        else
            option();
    }



    printf("\nDecoding value = ");
    for(int i=0; i<j; i++)
        printf("%d",result[i]);

    printf("\n");


    printf("\n\nAre you want to repeat?"
           "\n1 for repeat."
           "\n2 for Manchester Encoding."
           "\nAny number for main menu.\n");
    scanf("%d",&choice);

    if(choice==1)
        HamDecoding();
    else if(choice==2)
        HamEncodindg();
    else
        option();
}







//function for exit the project.
void Exit()
{
    printf("\nHave a good day sir"
           "\nHope your day will enjoyable.\n\n");
    exit(0);
}

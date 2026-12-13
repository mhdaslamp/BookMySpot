import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService - register', () => {
  let service: AuthService;
  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };

  const mockJwt = {
    signAsync: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwt },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('registers a new user, normalizes email, hashes password, assigns USER role, and omits passwordHash', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockImplementation(async ({ data }) => ({
      id: 'user-1',
      name: data.name,
      email: data.email,
      passwordHash: data.passwordHash,
      role: data.role,
      createdAt: new Date('2026-12-13T00:00:00.000Z'),
      updatedAt: new Date('2026-12-13T00:00:00.000Z'),
    }));

    const result = await service.register({
      name: 'Alice',
      email: '  Alice@Example.COM ',
      password: 'Password123!',
    });

    expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'alice@example.com' },
    });
    expect(mockPrisma.user.create).toHaveBeenCalledTimes(1);
    const createArg = mockPrisma.user.create.mock.calls[0][0].data;
    expect(createArg.email).toBe('alice@example.com');
    expect(createArg.role).toBe(Role.USER);
    expect(await bcrypt.compare('Password123!', createArg.passwordHash)).toBe(
      true,
    );
    expect(result).not.toHaveProperty('passwordHash');
    expect(result.email).toBe('alice@example.com');
    expect(result.role).toBe(Role.USER);
  });

  it('throws ConflictException when normalized email already exists', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'existing-1',
      email: 'alice@example.com',
    });

    await expect(
      service.register({
        name: 'Alice',
        email: 'ALICE@example.com',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ConflictException);

    expect(mockPrisma.user.create).not.toHaveBeenCalled();
  });

  describe('login', () => {
    it('authenticates valid credentials, normalizes email, returns signed JWT, and omits passwordHash', async () => {
      const passwordHash = await bcrypt.hash('Password123!', 10);
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        name: 'Alice',
        email: 'alice@example.com',
        passwordHash,
        role: Role.USER,
      });
      mockJwt.signAsync.mockResolvedValue('signed.jwt.token');

      const result = await service.login({
        email: '  ALICE@Example.com ',
        password: 'Password123!',
      });

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'alice@example.com' },
      });
      expect(mockJwt.signAsync).toHaveBeenCalledWith({
        sub: 'user-1',
        email: 'alice@example.com',
        role: Role.USER,
      });
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('throws UnauthorizedException for unknown email', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ email: 'unknown@example.com', password: 'Password123!' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for wrong password', async () => {
      const passwordHash = await bcrypt.hash('Password123!', 10);
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'alice@example.com',
        passwordHash,
        role: Role.USER,
      });

      await expect(
        service.login({ email: 'alice@example.com', password: 'WrongPassword!' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
